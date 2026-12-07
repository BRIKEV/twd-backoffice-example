import { signInAs, users } from '../../support/session'
import {
  approvedRefund,
  LIST_URL,
  mockRefunds,
  rejectedRefund,
  requestedRefund,
} from './refunds.mocks'

describe('Refunds', () => {
  beforeEach(() => {
    signInAs(users.admin)
  })

  describe('List', () => {
    it('should show every refund with its order, customer, amount, reason, date and status', () => {
      mockRefunds([requestedRefund, approvedRefund], { url: LIST_URL })
      cy.visit('/refunds')
      cy.wait('@getRefunds')

      cy.findByRole('row', { name: /REF-21/ })
        .should('contain.text', 'ORD-1010')
        .and('contain.text', 'Ada Lovelace')
        .and('contain.text', '€249.00')
        .and('contain.text', 'Item arrived damaged')
        .and('contain.text', '02 Mar 2026')
        .and('contain.text', 'Requested')
      cy.findByRole('link', { name: 'ORD-1011' }).should('have.attr', 'href', '/orders/1011')
      cy.findByText('Showing 1–2 of 2 refunds').should('be.visible')
    })

    it('should filter by status with the tabs and keep it in the URL', () => {
      mockRefunds([requestedRefund, approvedRefund])
      cy.visit('/refunds')
      cy.wait('@getRefunds')

      cy.findByRole('tab', { name: 'All' }).should('have.attr', 'aria-selected', 'true')
      mockRefunds([approvedRefund], { url: `${LIST_URL}&status=approved` })
      cy.findByRole('tab', { name: 'Approved' }).click()
      cy.wait('@getRefunds')

      cy.findByRole('row', { name: /REF-21/ }).should('not.exist')
      cy.findByRole('row', { name: /REF-22/ }).should('be.visible')
      cy.findByRole('tab', { name: 'Approved' }).should('have.attr', 'aria-selected', 'true')
      cy.location('search').should('eq', '?status=approved')
    })

    it('should search within the selected tab and read both from the URL', () => {
      mockRefunds([rejectedRefund], { url: `${LIST_URL}&status=rejected` })
      cy.visit('/refunds?status=rejected')
      cy.wait('@getRefunds')

      cy.findByRole('tab', { name: 'Rejected' }).should('have.attr', 'aria-selected', 'true')
      mockRefunds([rejectedRefund], { url: `${LIST_URL}&q=alan&status=rejected` })
      cy.findByLabelText('Search refunds').type('alan')
      cy.findByRole('button', { name: 'Search' }).click()
      cy.wait('@getRefunds')

      cy.findByRole('row', { name: /REF-23/ }).should('be.visible')
      cy.location('search').should('eq', '?search=alan&status=rejected')
    })

    it('should move between pages', () => {
      mockRefunds([requestedRefund], { total: 11 })
      cy.visit('/refunds')
      cy.wait('@getRefunds')

      cy.findByText('Page 1 of 2').should('be.visible')
      mockRefunds([approvedRefund], { url: '/api/refunds?_page=2&_limit=10', total: 11 })
      cy.findByRole('button', { name: 'Next' }).click()
      cy.wait('@getRefunds')

      cy.findByText('Showing 11–11 of 11 refunds').should('be.visible')
      cy.findByRole('row', { name: /REF-22/ }).should('be.visible')
      cy.location('search').should('eq', '?page=2')
    })

    it('should offer to clear the filters when nothing matches them', () => {
      mockRefunds([])
      cy.visit('/refunds?status=refunded')
      cy.wait('@getRefunds')

      cy.findByText('No refunds match your filters').should('be.visible')

      mockRefunds([requestedRefund], { url: LIST_URL })
      cy.findByRole('button', { name: 'Clear filters' }).click()
      cy.wait('@getRefunds')

      cy.findByRole('row', { name: /REF-21/ }).should('be.visible')
    })

    it('should show an error when the list fails and load it again on retry', () => {
      mockRefunds([], { status: 500 })
      cy.visit('/refunds')
      cy.wait('@getRefunds')

      cy.findByRole('alert').should('contain.text', 'Could not load refunds')

      mockRefunds([requestedRefund])
      cy.findByRole('button', { name: 'Retry' }).click()
      cy.wait('@getRefunds')

      cy.findByRole('row', { name: /REF-21/ }).should('be.visible')
      cy.findByRole('alert').should('not.exist')
    })
  })
})
