import { twd } from 'twd-js'

import { session } from '@/features/auth/session'
import type { User } from '@/features/auth/types'

/** Asks for the session again and waits until the app has applied the answer. */
const settleSession = () => session.refresh()

/** One user per role, as GET /api/me answers for them. */
export const users = {
  admin: { id: 1, name: 'Ana Torres', email: 'ana@backoffice.dev', role: 'admin' },
  sales: { id: 3, name: 'Marco Ruiz', email: 'marco@backoffice.dev', role: 'sales' },
  finance: { id: 4, name: 'Lena Vogel', email: 'lena@backoffice.dev', role: 'finance' },
  logistics: { id: 5, name: 'Omar Haddad', email: 'omar@backoffice.dev', role: 'logistics' },
  support: { id: 2, name: 'Sofia Marin', email: 'sofia@backoffice.dev', role: 'support' },
} satisfies Record<string, User>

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
