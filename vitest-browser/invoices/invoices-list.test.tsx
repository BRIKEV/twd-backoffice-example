import { screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import { currentUrl, renderApp } from '../support/render'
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

const openList = (url = '/invoices') => {
  mockUnpaid([sentInvoice, overdueInvoice])
  return renderApp(url)
}

describe('Invoices', () => {
  beforeEach(async () => {
    await signInAs(users.admin)
  })

  describe('List', () => {
    it('should show every invoice with its customer, dates, amount and status', async () => {
      mockInvoices([draftInvoice, overdueInvoice], { url: LIST_URL })
      openList()

      const draftRow = await screen.findByRole('row', { name: /INV-2026-001/ })
      expect(draftRow).toHaveTextContent('Ada Lovelace')
      expect(draftRow).toHaveTextContent('02 Mar 2026')
      expect(draftRow).toHaveTextContent('02 Apr 2026')
      expect(draftRow).toHaveTextContent('€588.00')
      expect(draftRow).toHaveTextContent('Draft')

      const overdueRow = screen.getByRole('row', { name: /INV-2026-003/ })
      expect(overdueRow).toHaveTextContent('Overdue')
      expect(overdueRow).toHaveTextContent('€139.50')
      expect(screen.getByText('Showing 1–2 of 2 invoices')).toBeVisible()
    })

    it('should sum what is outstanding and count the overdue invoices', async () => {
      mockInvoices([draftInvoice])
      openList()

      const outstanding = await screen.findByRole('region', { name: 'Outstanding' })
      await waitFor(() => expect(outstanding).toHaveTextContent('€797.50'))
      expect(screen.getByRole('region', { name: 'Overdue' })).toHaveTextContent('1')
    })

    it('should search on the server and keep the term in the URL', async () => {
      mockInvoices([draftInvoice, sentInvoice])
      const { router, user } = openList()
      await waitFor(() => expect(screen.getByRole('row', { name: /INV-2026-001/ })).toBeVisible())

      mockInvoices([sentInvoice], { url: `${LIST_URL}&q=grace` })
      await user.type(screen.getByLabelText('Search invoices'), 'grace')
      await user.click(screen.getByRole('button', { name: 'Search' }))

      await waitFor(() => expect(screen.queryByRole('row', { name: /INV-2026-001/ })).toBeNull())
      expect(screen.getByRole('row', { name: /INV-2026-002/ })).toBeVisible()
      expect(currentUrl(router)).toBe('/invoices?search=grace')
    })

    it('should filter by status', async () => {
      mockInvoices([draftInvoice, overdueInvoice])
      const { router, user } = openList()
      await waitFor(() => expect(screen.getByRole('row', { name: /INV-2026-001/ })).toBeVisible())

      mockInvoices([overdueInvoice], { url: `${LIST_URL}&status=overdue` })
      await user.click(screen.getByRole('combobox', { name: 'Filter by status' }))
      await user.click(await screen.findByRole('option', { name: 'Overdue' }))

      await waitFor(() => expect(screen.queryByRole('row', { name: /INV-2026-001/ })).toBeNull())
      expect(screen.getByRole('row', { name: /INV-2026-003/ })).toBeVisible()
      expect(currentUrl(router)).toBe('/invoices?status=overdue')
    })

    it('should read the filters from the URL and move between pages', async () => {
      mockInvoices([paidInvoice], { url: `${LIST_URL}&q=ada&status=paid`, total: 12 })
      const { router, user } = openList('/invoices?search=ada&status=paid')

      await waitFor(() => expect(screen.getByRole('row', { name: /INV-2026-004/ })).toBeVisible())
      expect(screen.getByLabelText('Search invoices')).toHaveValue('ada')
      expect(screen.getByRole('combobox', { name: 'Filter by status' })).toHaveTextContent('Paid')

      mockInvoices([draftInvoice], {
        url: '/api/invoices?_page=2&_limit=10&_sort=issueDate&_order=desc&q=ada&status=paid',
        total: 12,
      })
      await user.click(screen.getByRole('button', { name: 'Next' }))

      await waitFor(() => expect(screen.getByText('Showing 11–12 of 12 invoices')).toBeVisible())
      expect(currentUrl(router)).toBe('/invoices?search=ada&status=paid&page=2')
    })

    it('should offer to clear the filters when nothing matches them', async () => {
      mockInvoices([])
      const { router, user } = openList('/invoices?status=void')

      await waitFor(() => expect(screen.getByText('No invoices match your filters')).toBeVisible())

      mockInvoices([draftInvoice], { url: LIST_URL })
      await user.click(screen.getByRole('button', { name: 'Clear filters' }))

      await waitFor(() => expect(screen.getByRole('row', { name: /INV-2026-001/ })).toBeVisible())
      expect(currentUrl(router)).toBe('/invoices')
    })

    it('should show an error when the list fails and load it again on retry', async () => {
      mockInvoices([], { status: 500 })
      const { user } = openList()

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not load invoices')

      mockInvoices([draftInvoice])
      await user.click(screen.getByRole('button', { name: 'Retry' }))

      await waitFor(() => expect(screen.getByRole('row', { name: /INV-2026-001/ })).toBeVisible())
      expect(screen.queryByRole('alert')).toBeNull()
    })

    it('should open an invoice from its number', async () => {
      mockInvoices([draftInvoice])
      mockInvoice(draftInvoice)
      mockInvoicePayments(draftInvoice.id, [])
      const { router, user } = openList()

      await user.click(await screen.findByRole('link', { name: 'INV-2026-001' }))

      await waitFor(() =>
        expect(screen.getByRole('heading', { name: /INV-2026-001/, level: 1 })).toBeVisible(),
      )
      expect(currentUrl(router)).toBe('/invoices/1')
    })
  })
})
