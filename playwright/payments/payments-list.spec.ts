import { expect, test } from '../support/test'

import { signInAs, users } from '../support/session'
import { cardPayment, failedPayment, LIST_URL, mockPayments } from './payments.mocks'

test.describe('Payments', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, users.admin)
  })

  test.describe('List', () => {
    test('should show every payment with its invoice, customer, method, amount, date and status', async ({
      page,
    }) => {
      await mockPayments(page, [cardPayment, failedPayment], { url: LIST_URL })
      await page.goto('/payments')

      const cardRow = page.getByRole('row', { name: /PAY-70037/ })
      await expect(cardRow).toContainText('Ada Lovelace')
      await expect(cardRow).toContainText('Card')
      await expect(cardRow).toContainText('€261.50')
      await expect(cardRow).toContainText('02 Mar 2026')
      await expect(cardRow).toContainText('Completed')
      await expect(page.getByRole('link', { name: 'INV-2026-004' })).toHaveAttribute(
        'href',
        '/invoices/4',
      )

      const failedRow = page.getByRole('row', { name: /PAY-70111/ })
      await expect(failedRow).toContainText('PayPal')
      await expect(failedRow).toContainText('Failed')
      await expect(page.getByText('Showing 1–2 of 2 payments')).toBeVisible()
    })

    test('should search on the server and keep the term in the URL', async ({ page }) => {
      await mockPayments(page, [cardPayment, failedPayment])
      await page.goto('/payments')
      await expect(page.getByRole('row', { name: /PAY-70037/ })).toBeVisible()

      await mockPayments(page, [failedPayment], { url: `${LIST_URL}&q=PAY-70111` })
      await page.getByLabel('Search payments').fill('PAY-70111')
      await page.getByRole('button', { name: 'Search' }).click()

      await expect(page.getByRole('row', { name: /PAY-70037/ })).toHaveCount(0)
      await expect(page.getByRole('row', { name: /PAY-70111/ })).toBeVisible()
      await expect(page).toHaveURL(/\/payments\?search=PAY-70111/)
    })

    test('should filter by method and status together', async ({ page }) => {
      await mockPayments(page, [cardPayment, failedPayment])
      await page.goto('/payments')
      await expect(page.getByRole('row', { name: /PAY-70037/ })).toBeVisible()

      const byMethod = await mockPayments(page, [failedPayment], {
        url: `${LIST_URL}&method=paypal`,
      })
      await page.getByRole('combobox', { name: 'Filter by method' }).click()
      await page.getByRole('option', { name: 'PayPal' }).click()
      await expect.poll(() => byMethod.length).toBe(1)
      await expect(page).toHaveURL(/\/payments\?method=paypal/)

      await mockPayments(page, [failedPayment], { url: `${LIST_URL}&method=paypal&status=failed` })
      await page.getByRole('combobox', { name: 'Filter by status' }).click()
      await page.getByRole('option', { name: 'Failed' }).click()

      await expect(page.getByRole('row', { name: /PAY-70037/ })).toHaveCount(0)
      await expect(page.getByRole('row', { name: /PAY-70111/ })).toBeVisible()
      await expect(page).toHaveURL(/\/payments\?method=paypal&status=failed/)
    })

    test('should read the filters from the URL and move between pages', async ({ page }) => {
      await mockPayments(page, [cardPayment], {
        url: `${LIST_URL}&method=card&status=completed`,
        total: 15,
      })
      await page.goto('/payments?method=card&status=completed')

      await expect(page.getByRole('combobox', { name: 'Filter by method' })).toContainText('Card')
      await expect(page.getByRole('combobox', { name: 'Filter by status' })).toContainText(
        'Completed',
      )

      await mockPayments(page, [failedPayment], {
        url: '/api/payments?_page=2&_limit=10&_sort=paidAt&_order=desc&method=card&status=completed',
        total: 15,
      })
      await page.getByRole('button', { name: 'Next' }).click()

      await expect(page.getByText('Showing 11–15 of 15 payments')).toBeVisible()
      await expect(page).toHaveURL(/\/payments\?method=card&status=completed&page=2/)
    })

    test('should say there are no payments yet when the list is empty', async ({ page }) => {
      await mockPayments(page, [])
      await page.goto('/payments')

      await expect(page.getByText('No payments yet')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Clear filters' })).toHaveCount(0)
    })

    test('should show an error when the list fails and load it again on retry', async ({
      page,
    }) => {
      await mockPayments(page, [], { status: 500 })
      await page.goto('/payments')

      await expect(page.getByRole('alert')).toContainText('Could not load payments')

      await mockPayments(page, [cardPayment])
      await page.getByRole('button', { name: 'Retry' }).click()

      await expect(page.getByRole('row', { name: /PAY-70037/ })).toBeVisible()
      await expect(page.getByRole('alert')).toHaveCount(0)
    })
  })
})
