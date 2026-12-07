import type { Page } from '@playwright/test'

import type { User } from '../../src/features/auth/types'
import { users } from '../../src/testing/users'
import { mockApi } from './api'

export { users }

/** The app asks GET /api/me when it loads: answer with `user` before the first `page.goto`. */
export const signInAs = (page: Page, user: User) =>
  mockApi(page, { method: 'GET', url: '/api/me', response: user })
