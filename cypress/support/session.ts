import type { User } from '../../src/features/auth/types'
import { users } from '../../src/testing/users'
import { mockApi } from './api'

export { users }

/** The app asks GET /api/me when it loads: answer with `user` before the first `cy.visit`. */
export const signInAs = (user: User) =>
  mockApi('getMe', { method: 'GET', url: '/api/me', response: user })
