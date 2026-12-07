import { signInAs, users } from '../../support/session'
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
  cy.visit(url)
  cy.wait(['@getInvoices', '@getUnpaid'])
}

describe('Invoices', () => {
  beforeEach(() => {
    signInAs(users.admin)
  })

  describe('List', () => {
    it('should show every invoice with its customer, dates, amount and status', () => {
      mockInvoices([draftInvoice, overdueInvoice], { url: LIST_URL })
      openList()

      cy.findByRole('row', { name: /INV-2026-001/ })
        .should('contain.text', 'Ada Lovelace')
        .and('contain.text', '02 Mar 2026')
        .and('contain.text', '02 Apr 2026')
        .and('contain.text', '€588.00')
        .and('contain.text', 'Draft')

      cy.findByRole('row', { name: /INV-2026-003/ })
        .should('contain.text', 'Overdue')
        .and('contain.text', '€139.50')
      cy.findByText('Showing 1–2 of 2 invoices').should('be.visible')
    })

    it('should sum what is outstanding and count the overdue invoices', () => {
      mockInvoices([draftInvoice])
      openList()

      cy.findByRole('region', { name: 'Outstanding' }).should('contain.text', '€797.50')
      cy.findByRole('region', { name: 'Overdue' }).should('contain.text', '1')
    })

    it('should search on the server and keep the term in the URL', () => {
      mockInvoices([draftInvoice, sentInvoice])
      openList()

      mockInvoices([sentInvoice], { url: `${LIST_URL}&q=grace` })
      cy.findByLabelText('Search invoices').type('grace')
      cy.findByRole('button', { name: 'Search' }).click()
      cy.wait('@getInvoices')

      cy.findByRole('row', { name: /INV-2026-001/ }).should('not.exist')
      cy.findByRole('row', { name: /INV-2026-002/ }).should('be.visible')
      cy.location('search').should('eq', '?search=grace')
    })

    it('should filter by status', () => {
      mockInvoices([draftInvoice, overdueInvoice])
      openList()

      mockInvoices([overdueInvoice], { url: `${LIST_URL}&status=overdue` })
      cy.findByRole('combobox', { name: 'Filter by status' }).click()
      cy.findByRole('option', { name: 'Overdue' }).click()
      cy.wait('@getInvoices')

      cy.findByRole('row', { name: /INV-2026-001/ }).should('not.exist')
      cy.findByRole('row', { name: /INV-2026-003/ }).should('be.visible')
      cy.location('search').should('eq', '?status=overdue')
    })

    it('should read the filters from the URL and move between pages', () => {
      mockInvoices([paidInvoice], { url: `${LIST_URL}&q=ada&status=paid`, total: 12 })
      openList('/invoices?search=ada&status=paid')

      cy.findByLabelText('Search invoices').should('have.value', 'ada')
      cy.findByRole('combobox', { name: 'Filter by status' }).should('contain.text', 'Paid')

      mockInvoices([draftInvoice], {
        url: '/api/invoices?_page=2&_limit=10&_sort=issueDate&_order=desc&q=ada&status=paid',
        total: 12,
      })
      cy.findByRole('button', { name: 'Next' }).click()
      cy.wait('@getInvoices')

      cy.findByText('Showing 11–12 of 12 invoices').should('be.visible')
      cy.location('search').should('eq', '?search=ada&status=paid&page=2')
    })

    it('should offer to clear the filters when nothing matches them', () => {
      mockInvoices([])
      openList('/invoices?status=void')

      cy.findByText('No invoices match your filters').should('be.visible')

      mockInvoices([draftInvoice], { url: LIST_URL })
      cy.findByRole('button', { name: 'Clear filters' }).click()
      cy.wait('@getInvoices')

      cy.findByRole('row', { name: /INV-2026-001/ }).should('be.visible')
      cy.location().should((location) => {
        expect(location.pathname).to.equal('/invoices')
        expect(location.search).to.equal('')
      })
    })

    it('should show an error when the list fails and load it again on retry', () => {
      mockInvoices([], { status: 500 })
      openList()

      cy.findByRole('alert').should('contain.text', 'Could not load invoices')

      mockInvoices([draftInvoice])
      cy.findByRole('button', { name: 'Retry' }).click()
      cy.wait('@getInvoices')

      cy.findByRole('row', { name: /INV-2026-001/ }).should('be.visible')
      cy.findByRole('alert').should('not.exist')
    })

    it('should open an invoice from its number', () => {
      mockInvoices([draftInvoice])
      mockInvoice(draftInvoice)
      mockInvoicePayments(draftInvoice.id, [])
      openList()

      cy.findByRole('link', { name: 'INV-2026-001' }).click()
      cy.wait(['@getInvoice', '@getInvoicePayments'])

      cy.findByRole('heading', { name: /INV-2026-001/, level: 1 }).should('be.visible')
      cy.location('pathname').should('eq', '/invoices/1')
    })
  })
})
