import { expect, test } from '../support/test'

import { signInAs, users } from '../support/session'
import {
  approvedRefund,
  LIST_URL,
  mockRefunds,
  rejectedRefund,
  requestedRefund,
} from './refunds.mocks'

test.describe('Refunds', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, users.admin)
  })

  test.describe('List', () => {
    test('should show every refund with its order, customer, amount, reason, date and status', async ({
      page,
    }) => {
      await mockRefunds(page, [requestedRefund, approvedRefund], { url: LIST_URL })
      await page.goto('/refunds')

      const row = page.getByRole('row', { name: /REF-21/ })
      await expect(row).toContainText('ORD-1010')
      await expect(row).toContainText('Ada Lovelace')
      await expect(row).toContainText('€249.00')
      await expect(row).toContainText('Item arrived damaged')
      await expect(row).toContainText('02 Mar 2026')
      await expect(row).toContainText('Requested')
      await expect(page.getByRole('link', { name: 'ORD-1011' })).toHaveAttribute(
        'href',
        '/orders/1011',
      )
      await expect(page.getByText('Showing 1–2 of 2 refunds')).toBeVisible()
    })

    test('should filter by status with the tabs and keep it in the URL', async ({ page }) => {
      await mockRefunds(page, [requestedRefund, approvedRefund])
      await page.goto('/refunds')
      await expect(page.getByRole('row', { name: /REF-21/ })).toBeVisible()

      await expect(page.getByRole('tab', { name: 'All' })).toHaveAttribute('aria-selected', 'true')
      await mockRefunds(page, [approvedRefund], { url: `${LIST_URL}&status=approved` })
      await page.getByRole('tab', { name: 'Approved' }).click()

      await expect(page.getByRole('row', { name: /REF-21/ })).toHaveCount(0)
      await expect(page.getByRole('row', { name: /REF-22/ })).toBeVisible()
      await expect(page.getByRole('tab', { name: 'Approved' })).toHaveAttribute(
        'aria-selected',
        'true',
      )
      await expect(page).toHaveURL(/\/refunds\?status=approved/)
    })

    test('should search within the selected tab and read both from the URL', async ({ page }) => {
      await mockRefunds(page, [rejectedRefund], { url: `${LIST_URL}&status=rejected` })
      await page.goto('/refunds?status=rejected')

      await expect(page.getByRole('tab', { name: 'Rejected' })).toHaveAttribute(
        'aria-selected',
        'true',
      )
      await expect(page.getByRole('row', { name: /REF-23/ })).toBeVisible()
      const searched = await mockRefunds(page, [rejectedRefund], {
        url: `${LIST_URL}&q=alan&status=rejected`,
      })
      await page.getByLabel('Search refunds').fill('alan')
      await page.getByRole('button', { name: 'Search' }).click()
      await expect.poll(() => searched.length).toBeGreaterThan(0)

      await expect(page.getByRole('row', { name: /REF-23/ })).toBeVisible()
      await expect(page).toHaveURL(/\/refunds\?search=alan&status=rejected/)
    })

    test('should move between pages', async ({ page }) => {
      await mockRefunds(page, [requestedRefund], { total: 11 })
      await page.goto('/refunds')

      await expect(page.getByText('Page 1 of 2')).toBeVisible()
      await mockRefunds(page, [approvedRefund], {
        url: '/api/refunds?_page=2&_limit=10',
        total: 11,
      })
      await page.getByRole('button', { name: 'Next' }).click()

      await expect(page.getByText('Showing 11–11 of 11 refunds')).toBeVisible()
      await expect(page.getByRole('row', { name: /REF-22/ })).toBeVisible()
      await expect(page).toHaveURL(/\/refunds\?page=2/)
    })

    test('should offer to clear the filters when nothing matches them', async ({ page }) => {
      await mockRefunds(page, [])
      await page.goto('/refunds?status=refunded')

      await expect(page.getByText('No refunds match your filters')).toBeVisible()

      await mockRefunds(page, [requestedRefund], { url: LIST_URL })
      await page.getByRole('button', { name: 'Clear filters' }).click()

      await expect(page.getByRole('row', { name: /REF-21/ })).toBeVisible()
    })

    test('should show an error when the list fails and load it again on retry', async ({
      page,
    }) => {
      await mockRefunds(page, [], { status: 500 })
      await page.goto('/refunds')

      await expect(page.getByRole('alert')).toContainText('Could not load refunds')

      await mockRefunds(page, [requestedRefund])
      await page.getByRole('button', { name: 'Retry' }).click()

      await expect(page.getByRole('row', { name: /REF-21/ })).toBeVisible()
      await expect(page.getByRole('alert')).toHaveCount(0)
    })
  })
})
