import { signInAs, users } from '../../support/session'
import { cardPayment, failedPayment, LIST_URL, mockPayments } from './payments.mocks'

describe('Payments', () => {
  beforeEach(() => {
    signInAs(users.admin)
  })

  describe('List', () => {
    it('should show every payment with its invoice, customer, method, amount, date and status', () => {
      mockPayments([cardPayment, failedPayment], { url: LIST_URL })
      cy.visit('/payments')
      cy.wait('@getPayments')

      cy.findByRole('row', { name: /PAY-70037/ })
        .should('contain.text', 'Ada Lovelace')
        .and('contain.text', 'Card')
        .and('contain.text', '€261.50')
        .and('contain.text', '02 Mar 2026')
        .and('contain.text', 'Completed')
      cy.findByRole('link', { name: 'INV-2026-004' }).should('have.attr', 'href', '/invoices/4')

      cy.findByRole('row', { name: /PAY-70111/ })
        .should('contain.text', 'PayPal')
        .and('contain.text', 'Failed')
      cy.findByText('Showing 1–2 of 2 payments').should('be.visible')
    })

    it('should search on the server and keep the term in the URL', () => {
      mockPayments([cardPayment, failedPayment])
      cy.visit('/payments')
      cy.wait('@getPayments')

      mockPayments([failedPayment], { url: `${LIST_URL}&q=PAY-70111` })
      cy.findByLabelText('Search payments').type('PAY-70111')
      cy.findByRole('button', { name: 'Search' }).click()
      cy.wait('@getPayments')

      cy.findByRole('row', { name: /PAY-70037/ }).should('not.exist')
      cy.findByRole('row', { name: /PAY-70111/ }).should('be.visible')
      cy.location('search').should('eq', '?search=PAY-70111')
    })

    it('should filter by method and status together', () => {
      mockPayments([cardPayment, failedPayment])
      cy.visit('/payments')
      cy.wait('@getPayments')

      mockPayments([failedPayment], { url: `${LIST_URL}&method=paypal` })
      cy.findByRole('combobox', { name: 'Filter by method' }).click()
      cy.findByRole('option', { name: 'PayPal' }).click()
      cy.wait('@getPayments')
      cy.location('search').should('eq', '?method=paypal')

      mockPayments([failedPayment], { url: `${LIST_URL}&method=paypal&status=failed` })
      cy.findByRole('combobox', { name: 'Filter by status' }).click()
      cy.findByRole('option', { name: 'Failed' }).click()
      cy.wait('@getPayments')

      cy.findByRole('row', { name: /PAY-70037/ }).should('not.exist')
      cy.findByRole('row', { name: /PAY-70111/ }).should('be.visible')
      cy.location('search').should('eq', '?method=paypal&status=failed')
    })

    it('should read the filters from the URL and move between pages', () => {
      mockPayments([cardPayment], {
        url: `${LIST_URL}&method=card&status=completed`,
        total: 15,
      })
      cy.visit('/payments?method=card&status=completed')
      cy.wait('@getPayments')

      cy.findByRole('combobox', { name: 'Filter by method' }).should('contain.text', 'Card')
      cy.findByRole('combobox', { name: 'Filter by status' }).should('contain.text', 'Completed')

      mockPayments([failedPayment], {
        url: '/api/payments?_page=2&_limit=10&_sort=paidAt&_order=desc&method=card&status=completed',
        total: 15,
      })
      cy.findByRole('button', { name: 'Next' }).click()
      cy.wait('@getPayments')

      cy.findByText('Showing 11–15 of 15 payments').should('be.visible')
      cy.location('search').should('eq', '?method=card&status=completed&page=2')
    })

    it('should say there are no payments yet when the list is empty', () => {
      mockPayments([])
      cy.visit('/payments')
      cy.wait('@getPayments')

      cy.findByText('No payments yet').should('be.visible')
      cy.findByRole('button', { name: 'Clear filters' }).should('not.exist')
    })

    it('should show an error when the list fails and load it again on retry', () => {
      mockPayments([], { status: 500 })
      cy.visit('/payments')
      cy.wait('@getPayments')

      cy.findByRole('alert').should('contain.text', 'Could not load payments')

      mockPayments([cardPayment])
      cy.findByRole('button', { name: 'Retry' }).click()
      cy.wait('@getPayments')

      cy.findByRole('row', { name: /PAY-70037/ }).should('be.visible')
      cy.findByRole('alert').should('not.exist')
    })
  })
})
