import { type Page } from '@playwright/test'

import { expect, test } from '../support/test'

import { signInAs, users } from '../support/session'
import {
  draftInvoice,
  LIST_URL,
  mockInvoice,
  mockInvoicePayments,
  mockInvoices,
  mockUnpaid,
  overdueInvoice,
  paidInvoice,
  sentInvoice,
} from './invoices.mocks'

const openList = async (page: Page, url = '/invoices') => {
  await mockUnpaid(page, [sentInvoice, overdueInvoice])
  await page.goto(url)
}

test.describe('Invoices', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, users.admin)
  })

  test.describe('List', () => {
    test('should show every invoice with its customer, dates, amount and status', async ({
      page,
    }) => {
      await mockInvoices(page, [draftInvoice, overdueInvoice], { url: LIST_URL })
      await openList(page)

      const draftRow = page.getByRole('row', { name: /INV-2026-001/ })
      await expect(draftRow).toContainText('Ada Lovelace')
      await expect(draftRow).toContainText('02 Mar 2026')
      await expect(draftRow).toContainText('02 Apr 2026')
      await expect(draftRow).toContainText('€588.00')
      await expect(draftRow).toContainText('Draft')

      const overdueRow = page.getByRole('row', { name: /INV-2026-003/ })
      await expect(overdueRow).toContainText('Overdue')
      await expect(overdueRow).toContainText('€139.50')
      await expect(page.getByText('Showing 1–2 of 2 invoices')).toBeVisible()
    })

    test('should sum what is outstanding and count the overdue invoices', async ({ page }) => {
      await mockInvoices(page, [draftInvoice])
      await openList(page)

      await expect(page.getByRole('region', { name: 'Outstanding' })).toContainText('€797.50')
      await expect(page.getByRole('region', { name: 'Overdue' })).toContainText('1')
    })

    test('should search on the server and keep the term in the URL', async ({ page }) => {
      await mockInvoices(page, [draftInvoice, sentInvoice])
      await openList(page)
      await expect(page.getByRole('row', { name: /INV-2026-001/ })).toBeVisible()

      await mockInvoices(page, [sentInvoice], { url: `${LIST_URL}&q=grace` })
      await page.getByLabel('Search invoices').fill('grace')
      await page.getByRole('button', { name: 'Search' }).click()

      await expect(page.getByRole('row', { name: /INV-2026-001/ })).toHaveCount(0)
      await expect(page.getByRole('row', { name: /INV-2026-002/ })).toBeVisible()
      await expect(page).toHaveURL(/\/invoices\?search=grace/)
    })

    test('should filter by status', async ({ page }) => {
      await mockInvoices(page, [draftInvoice, overdueInvoice])
      await openList(page)
      await expect(page.getByRole('row', { name: /INV-2026-001/ })).toBeVisible()

      await mockInvoices(page, [overdueInvoice], { url: `${LIST_URL}&status=overdue` })
      await page.getByRole('combobox', { name: 'Filter by status' }).click()
      await page.getByRole('option', { name: 'Overdue' }).click()

      await expect(page.getByRole('row', { name: /INV-2026-001/ })).toHaveCount(0)
      await expect(page.getByRole('row', { name: /INV-2026-003/ })).toBeVisible()
      await expect(page).toHaveURL(/\/invoices\?status=overdue/)
    })

    test('should read the filters from the URL and move between pages', async ({ page }) => {
      await mockInvoices(page, [paidInvoice], { url: `${LIST_URL}&q=ada&status=paid`, total: 12 })
      await openList(page, '/invoices?search=ada&status=paid')

      await expect(page.getByLabel('Search invoices')).toHaveValue('ada')
      await expect(page.getByRole('combobox', { name: 'Filter by status' })).toContainText('Paid')

      await mockInvoices(page, [draftInvoice], {
        url: '/api/invoices?_page=2&_limit=10&_sort=issueDate&_order=desc&q=ada&status=paid',
        total: 12,
      })
      await page.getByRole('button', { name: 'Next' }).click()

      await expect(page.getByText('Showing 11–12 of 12 invoices')).toBeVisible()
      await expect(page).toHaveURL(/\/invoices\?search=ada&status=paid&page=2/)
    })

    test('should offer to clear the filters when nothing matches them', async ({ page }) => {
      await mockInvoices(page, [])
      await openList(page, '/invoices?status=void')

      await expect(page.getByText('No invoices match your filters')).toBeVisible()

      await mockInvoices(page, [draftInvoice], { url: LIST_URL })
      await page.getByRole('button', { name: 'Clear filters' }).click()

      await expect(page.getByRole('row', { name: /INV-2026-001/ })).toBeVisible()
      await expect(page).toHaveURL('/invoices')
    })

    test('should show an error when the list fails and load it again on retry', async ({
      page,
    }) => {
      await mockInvoices(page, [], { status: 500 })
      await openList(page)

      await expect(page.getByRole('alert')).toContainText('Could not load invoices')

      await mockInvoices(page, [draftInvoice])
      await page.getByRole('button', { name: 'Retry' }).click()

      await expect(page.getByRole('row', { name: /INV-2026-001/ })).toBeVisible()
      await expect(page.getByRole('alert')).toHaveCount(0)
    })

    test('should open an invoice from its number', async ({ page }) => {
      await mockInvoices(page, [draftInvoice])
      await mockInvoice(page, draftInvoice)
      await mockInvoicePayments(page, draftInvoice.id, [])
      await openList(page)

      await page.getByRole('link', { name: 'INV-2026-001' }).click()

      await expect(page.getByRole('heading', { name: /INV-2026-001/, level: 1 })).toBeVisible()
      await expect(page).toHaveURL(/\/invoices\/1/)
    })
  })
})
