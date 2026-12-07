import { expect, screenDom, screenDomGlobal, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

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

const openList = async (url = '/invoices') => {
  await mockUnpaid([sentInvoice, overdueInvoice])
  // `true` remounts the page even when the previous test left it open on another query string,
  // so the summary, which loads once on mount, is requested again.
  await twd.visit(url, true)
  await twd.waitForRequests(['getInvoices', 'getUnpaid'])
}

describe('Invoices', () => {
  beforeEach(async () => {
    twd.clearRequestMockRules()
    await signInAs(users.admin)
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  describe('List', () => {
    it('should show every invoice with its customer, dates, amount and status', async () => {
      await mockInvoices([draftInvoice, overdueInvoice], { url: LIST_URL })
      await openList()

      const draftRow = await screenDom.findByRole('row', { name: /INV-2026-001/ })
      twd.should(draftRow, 'contain.text', 'Ada Lovelace')
      twd.should(draftRow, 'contain.text', '02 Mar 2026')
      twd.should(draftRow, 'contain.text', '02 Apr 2026')
      twd.should(draftRow, 'contain.text', '€588.00')
      twd.should(draftRow, 'contain.text', 'Draft')

      const overdueRow = await screenDom.findByRole('row', { name: /INV-2026-003/ })
      twd.should(overdueRow, 'contain.text', 'Overdue')
      twd.should(overdueRow, 'contain.text', '€139.50')
      twd.should(await screenDom.findByText('Showing 1–2 of 2 invoices'), 'be.visible')
    })

    it('should sum what is outstanding and count the overdue invoices', async () => {
      await mockInvoices([draftInvoice])
      await openList()

      const outstanding = await screenDom.findByRole('region', { name: 'Outstanding' })
      twd.should(outstanding, 'contain.text', '€797.50')
      const overdue = await screenDom.findByRole('region', { name: 'Overdue' })
      twd.should(overdue, 'contain.text', '1')
    })

    it('should search on the server and keep the term in the URL', async () => {
      await mockInvoices([draftInvoice, sentInvoice])
      await openList()

      await mockInvoices([sentInvoice], { url: `${LIST_URL}&q=grace` })
      await userEvent.type(await screenDom.findByLabelText('Search invoices'), 'grace')
      await userEvent.click(await screenDom.findByRole('button', { name: 'Search' }))
      await twd.waitForRequest('getInvoices')

      await twd.waitFor(() => {
        expect(screenDom.queryByRole('row', { name: /INV-2026-001/ })).to.equal(null)
      })
      twd.should(await screenDom.findByRole('row', { name: /INV-2026-002/ }), 'be.visible')
      await twd.url().should('contain.url', '/invoices?search=grace')
    })

    it('should filter by status', async () => {
      await mockInvoices([draftInvoice, overdueInvoice])
      await openList()

      await mockInvoices([overdueInvoice], { url: `${LIST_URL}&status=overdue` })
      await userEvent.click(await screenDom.findByRole('combobox', { name: 'Filter by status' }))
      await userEvent.click(await screenDomGlobal.findByRole('option', { name: 'Overdue' }))
      await twd.waitForRequest('getInvoices')

      await twd.waitFor(() => {
        expect(screenDom.queryByRole('row', { name: /INV-2026-001/ })).to.equal(null)
      })
      twd.should(await screenDom.findByRole('row', { name: /INV-2026-003/ }), 'be.visible')
      await twd.url().should('contain.url', '/invoices?status=overdue')
    })

    it('should read the filters from the URL and move between pages', async () => {
      await mockInvoices([paidInvoice], { url: `${LIST_URL}&q=ada&status=paid`, total: 12 })
      await openList('/invoices?search=ada&status=paid')

      twd.should(await screenDom.findByLabelText('Search invoices'), 'have.value', 'ada')
      twd.should(
        await screenDom.findByRole('combobox', { name: 'Filter by status' }),
        'contain.text',
        'Paid',
      )

      await mockInvoices([draftInvoice], {
        url: '/api/invoices?_page=2&_limit=10&_sort=issueDate&_order=desc&q=ada&status=paid',
        total: 12,
      })
      await userEvent.click(await screenDom.findByRole('button', { name: 'Next' }))
      await twd.waitForRequest('getInvoices')

      twd.should(await screenDom.findByText('Showing 11–12 of 12 invoices'), 'be.visible')
      await twd.url().should('contain.url', '/invoices?search=ada&status=paid&page=2')
    })

    it('should offer to clear the filters when nothing matches them', async () => {
      await mockInvoices([])
      await openList('/invoices?status=void')

      twd.should(await screenDom.findByText('No invoices match your filters'), 'be.visible')

      await mockInvoices([draftInvoice], { url: LIST_URL })
      await userEvent.click(await screenDom.findByRole('button', { name: 'Clear filters' }))
      await twd.waitForRequest('getInvoices')

      twd.should(await screenDom.findByRole('row', { name: /INV-2026-001/ }), 'be.visible')
      await twd.url().should('eq', `${window.location.origin}/invoices`)
    })

    it('should show an error when the list fails and load it again on retry', async () => {
      await mockInvoices([], { status: 500 })
      await openList()

      twd.should(await screenDom.findByRole('alert'), 'contain.text', 'Could not load invoices')

      await mockInvoices([draftInvoice])
      await userEvent.click(await screenDom.findByRole('button', { name: 'Retry' }))
      await twd.waitForRequest('getInvoices')

      twd.should(await screenDom.findByRole('row', { name: /INV-2026-001/ }), 'be.visible')
      expect(screenDom.queryByRole('alert')).to.equal(null)
    })

    it('should open an invoice from its number', async () => {
      await mockInvoices([draftInvoice])
      await mockInvoice(draftInvoice)
      await mockInvoicePayments(draftInvoice.id, [])
      await openList()

      await userEvent.click(await screenDom.findByRole('link', { name: 'INV-2026-001' }))
      await twd.waitForRequests(['getInvoice', 'getInvoicePayments'])

      twd.should(
        await screenDom.findByRole('heading', { name: /INV-2026-001/, level: 1 }),
        'be.visible',
      )
      await twd.url().should('contain.url', '/invoices/1')
    })
  })
})
