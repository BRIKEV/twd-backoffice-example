import { isAxiosError } from 'axios'
import { useSyncExternalStore } from 'react'

import { http } from '@/lib/http'

import { authApi } from './api'
import type { User } from './types'

export type SessionState =
  | { status: 'loading' }
  | { status: 'signed-in'; user: User }
  | { status: 'signed-out'; expired: boolean }
  | { status: 'error' }

let state: SessionState = { status: 'loading' }
const listeners = new Set<() => void>()
// Bumped by every change, so a /me answer that arrives after a newer change is dropped.
let generation = 0

const set = (next: SessionState) => {
  state = next
  for (const listener of listeners) listener()
}

const isUnauthorized = (error: unknown) => isAxiosError(error) && error.response?.status === 401

/**
 * Who is signed in, shared by the whole app. The session itself is a cookie the server sets on
 * login; the app learns who it belongs to from GET /api/me.
 */
export const session = {
  getState: () => state,
  subscribe: (listener: () => void) => {
    listeners.add(listener)
    return () => {
      listeners.delete(listener)
    }
  },
  /** Asks the server who is signed in: on start, and whenever the session may have changed. */
  refresh: async () => {
    const current = ++generation
    // A signed-in user keeps the app on screen while it checks again.
    if (state.status !== 'signed-in') set({ status: 'loading' })
    try {
      const user = await authApi.me()
      if (current === generation) set({ status: 'signed-in', user })
    } catch (error) {
      if (current !== generation) return
      set(isUnauthorized(error) ? { status: 'signed-out', expired: false } : { status: 'error' })
    }
  },
  signedIn: (user: User) => {
    generation++
    set({ status: 'signed-in', user })
  },
  signOut: async () => {
    await authApi.logout()
    generation++
    set({ status: 'signed-out', expired: false })
  },
}

// Any request answered 401 while signed in means the session expired on the server.
http.interceptors.response.use(undefined, (error: unknown) => {
  if (isUnauthorized(error) && state.status === 'signed-in') {
    generation++
    set({ status: 'signed-out', expired: true })
  }
  return Promise.reject(error)
})

export const useSession = () => useSyncExternalStore(session.subscribe, session.getState)

/** The signed-in user. Only for components rendered inside RequireSession. */
export const useUser = () => {
  const current = useSession()
  if (current.status !== 'signed-in') throw new Error('useUser needs a signed-in session')
  return current.user
}
