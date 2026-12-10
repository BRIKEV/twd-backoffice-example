import type { Refund } from '../../../src/features/refunds/types'
import { mockApi } from '../../support/api'
import { signInAs, users } from '../../support/session'
import { approvedRefund, mockRefund, rejectedRefund, requestedRefund } from './refunds.mocks'

const openRefund = (refund: Refund) => {
  mockRefund(refund)
  cy.visit(`/refunds/${refund.id}`)
  cy.wait('@getRefund')
}

const mockChange = (refund: Refund, response: Refund | { message: string }, status = 200) =>
  mockApi('changeRefund', {
    method: 'PATCH',
    url: `/api/refunds/${refund.id}`,
    response,
    status,
  })

describe('Refunds', () => {
  beforeEach(() => {
    signInAs(users.admin)
  })

  describe('Detail', () => {
    it('should show the refund, its order and why it was rejected', () => {
      openRefund(rejectedRefund)

      cy.findByRole('heading', { name: /REF-23/, level: 1 }).should('contain.text', 'Rejected')
      cy.findByText('Alan Turing · Requested 20 Jan 2026').should('be.visible')
      cy.findByRole('link', { name: 'ORD-1012' }).should('have.attr', 'href', '/orders/1012')
      cy.findByText('€30.00').should('be.visible')
      cy.findByText('Outside the 30-day return window.').should('be.visible')
      cy.findByRole('button', { name: 'Approve' }).should('not.exist')
      cy.findByRole('button', { name: 'Mark as refunded' }).should('not.exist')
    })

    it('should say the refund does not exist when the server answers 404', () => {
      mockRefund(requestedRefund, 404)
      cy.visit('/refunds/21')
      cy.wait('@getRefund')

      cy.findByRole('heading', { name: 'Refund not found' }).should('be.visible')
      cy.findByRole('link', { name: 'Back to refunds' }).should('be.visible')
    })

    it('should approve a requested refund', () => {
      openRefund(requestedRefund)
      mockChange(requestedRefund, { ...requestedRefund, status: 'approved' })

      cy.findByRole('button', { name: 'Approve' }).click()
      cy.wait('@changeRefund').its('request.body').should('deep.equal', { status: 'approved' })

      cy.findByText('REF-21 approved').should('be.visible')
      cy.findByRole('heading', { name: /REF-21/, level: 1 }).should('contain.text', 'Approved')
      cy.findByRole('button', { name: 'Mark as refunded' }).should('be.visible')
      cy.findByRole('button', { name: 'Reject' }).should('not.exist')
    })

    it('should reject a refund only with a note', () => {
      openRefund(requestedRefund)
      mockChange(requestedRefund, {
        ...requestedRefund,
        status: 'rejected',
        rejectionNote: 'Damage caused by the customer.',
      })

      cy.findByRole('button', { name: 'Reject' }).click()
      cy.findByRole('dialog', { name: 'Reject REF-21?' }).should('be.visible')
      cy.findByRole('button', { name: 'Reject refund' }).click()
      cy.findByText('Explain why the refund is rejected').should('be.visible')
      cy.get('@changeRefund.all').should('have.length', 0)

      cy.findByLabelText('Rejection note').type('Damage caused by the customer.')
      cy.findByRole('button', { name: 'Reject refund' }).click()
      cy.wait('@changeRefund').its('request.body').should('deep.equal', {
        status: 'rejected',
        rejectionNote: 'Damage caused by the customer.',
      })

      cy.findByText('REF-21 rejected').should('be.visible')
      cy.findByRole('dialog').should('not.exist')
      cy.findByRole('heading', { name: /REF-21/, level: 1 }).should('contain.text', 'Rejected')
      cy.findByText('Damage caused by the customer.').should('be.visible')
    })

    it('should mark an approved refund as refunded', () => {
      openRefund(approvedRefund)
      mockChange(approvedRefund, { ...approvedRefund, status: 'refunded' })

      cy.findByRole('button', { name: 'Mark as refunded' }).click()
      cy.wait('@changeRefund').its('request.body').should('deep.equal', { status: 'refunded' })

      cy.findByText('REF-22 refunded').should('be.visible')
      cy.findByRole('heading', { name: /REF-22/, level: 1 }).should('contain.text', 'Refunded')
      cy.findByRole('button', { name: 'Mark as refunded' }).should('not.exist')
    })

    it('should keep the status and tell the user when the change fails', () => {
      openRefund(approvedRefund)
      mockChange(approvedRefund, { message: 'boom' }, 500)

      cy.findByRole('button', { name: 'Mark as refunded' }).click()
      cy.wait('@changeRefund')

      cy.findByText('Could not update REF-22').should('be.visible')
      cy.findByRole('heading', { name: /REF-22/, level: 1 }).should('contain.text', 'Approved')
    })
  })
})
