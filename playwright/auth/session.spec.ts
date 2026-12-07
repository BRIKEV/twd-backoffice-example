import { expect, test } from '../support/test'

import { draftOrder, mockOrders } from '../orders/orders.mocks'
import { mockApi } from '../support/api'
import { signInAs, users } from '../support/session'
import { mockLogout } from './auth.mocks'

test.describe('Session', () => {
  test('should sign out from the account menu', async ({ page }) => {
    await signInAs(page, users.admin)
    await mockOrders(page, [draftOrder])
    const logout = await mockLogout(page)
    await page.goto('/orders')
    await expect(page.getByRole('row', { name: /ORD-1001/ })).toBeVisible()

    await page.getByRole('button', { name: 'Account' }).click()
    const menu = page.getByRole('menu')
    await expect(menu).toContainText('ana@backoffice.dev')
    await expect(menu).toContainText('Admin')
    await page.getByRole('menuitem', { name: 'Sign out' }).click()
    await expect.poll(() => logout.length).toBe(1)

    await expect(page.getByRole('heading', { name: /Sign in/ })).toBeVisible()
    await expect(page).toHaveURL('/login')
  })

  test('should ask the user to sign in again when the session expires', async ({ page }) => {
    await signInAs(page, users.admin)
    await mockOrders(page, [draftOrder])
    await page.goto('/orders')
    await expect(page.getByRole('row', { name: /ORD-1001/ })).toBeVisible()

    // The session expires on the server while the user keeps working.
    const orders = await mockApi(page, {
      method: 'GET',
      url: '/api/orders',
      response: { message: 'Not signed in' },
      status: 401,
    })
    // Through the app, without a reload, like TWD's client-side visit.
    await page.getByRole('combobox', { name: 'Filter by status' }).click()
    await page.getByRole('option', { name: 'Paid' }).click()
    await expect.poll(() => orders.length).toBeGreaterThan(0)

    await expect(page.getByText('Your session has expired. Sign in again.')).toBeVisible()
    await expect(page).toHaveURL(/\/login\?redirect=%2Forders%3Fstatus%3Dpaid&expired=true/)
  })

  test('should show an error when the session cannot be checked and check again on retry', async ({
    page,
  }) => {
    await mockApi(page, {
      method: 'GET',
      url: '/api/me',
      response: { message: 'boom' },
      status: 500,
    })
    await page.goto('/orders')

    await expect(page.getByRole('alert')).toContainText('Could not check your session')

    await signInAs(page, users.admin)
    await mockOrders(page, [draftOrder])
    await page.getByRole('button', { name: 'Retry' }).click()

    await expect(page.getByRole('row', { name: /ORD-1001/ })).toBeVisible()
  })
})
