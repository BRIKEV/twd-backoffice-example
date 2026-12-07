import { twd } from 'twd-js'

import { session } from '@/features/auth/session'
import type { User } from '@/features/auth/types'

export { users } from './users'

/** Asks for the session again and waits until the app has applied the answer. */
const settleSession = () => session.refresh()

/**
 * Starts the test signed in as `user`: GET /api/me answers with them and the app asks again, as
 * it does when a page loads. Call it in `beforeEach`, after clearing the mock rules.
 */
export const signInAs = async (user: User) => {
  await twd.mockRequest('getMe', { method: 'GET', url: '/api/me', response: user })
  await settleSession()
}

/** Starts the test signed out: GET /api/me answers 401. */
export const signOut = async () => {
  await twd.mockRequest('getMe', {
    method: 'GET',
    url: '/api/me',
    response: { message: 'Not signed in' },
    status: 401,
  })
  await settleSession()
}
