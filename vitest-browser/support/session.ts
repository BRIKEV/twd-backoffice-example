import { session } from '@/features/auth/session'
import type { User } from '@/features/auth/types'

import { mockApi } from './api'

export { users } from '@/testing/users'

/** Starts the test signed in as `user`: GET /api/me answers with them and the app asks again. */
export const signInAs = async (user: User) => {
  mockApi({ method: 'GET', url: '/api/me', response: user })
  await session.refresh()
}

/** Starts the test signed out: GET /api/me answers 401. */
export const signOut = async () => {
  mockApi({ method: 'GET', url: '/api/me', response: { message: 'Not signed in' }, status: 401 })
  await session.refresh()
}
