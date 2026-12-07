import type { Refund } from '../../../src/features/refunds/types'
import { mockApi } from '../../support/api'
import { signInAs, users } from '../../support/session'
import { mockRefund, mockRefundableOrders } from './refunds.mocks'

const created: Refund = {
  id: 31,
  orderId: 1010,
  customerName: 'Ada Lovelace',
  amount: 25,
  reason: 'Cables missing from the box',
  status: 'requested',
  requestedAt: '2026-12-06T10:00:00.000Z',
}

const openForm = () => {
  mockRefundableOrders()
  cy.visit('/refunds/new')
  cy.wait('@getRefundableOrders')
}

const chooseOrder = (name: RegExp) => {
  cy.findByRole('combobox', { name: 'Order' }).click()
  // Radix opens the list over the trigger, so the first option sits where the trigger was clicked,
  // and Radix ignores a pointerup within 10px of that pointerdown: click the option off-centre.
  cy.findByRole('option', { name }).click('right')
}

describe('Refunds', () => {
  beforeEach(() => {
    signInAs(users.admin)
  })

  describe('Requesting a refund', () => {
    it('should request a refund for a paid order and open it', () => {
      openForm()
      mockApi('createRefund', {
        method: 'POST',
        url: '/api/refunds',
        response: created,
        status: 201,
      })
      mockRefund(created)

      chooseOrder(/ORD-1010 · Ada Lovelace/)
      cy.findByText('Order total €274.00').should('be.visible')
      cy.findByLabelText('Amount').type('25')
      cy.findByLabelText('Reason').type('  Cables missing from the box  ')
      cy.findByRole('button', { name: 'Request refund' }).click()
      cy.wait('@createRefund')
        .its('request.body')
        .should((body) => {
          expect(body).to.deep.include({
            orderId: 1010,
            customerName: 'Ada Lovelace',
            amount: 25,
            reason: 'Cables missing from the box',
            status: 'requested',
          })
          expect(body.requestedAt).to.be.a('string')
        })
      cy.wait('@getRefund')

      cy.findByText('REF-31 requested').should('be.visible')
      cy.location('pathname').should('eq', '/refunds/31')
      cy.findByRole('heading', { name: /REF-31/, level: 1 }).should('contain.text', 'Requested')
    })

    it('should not send anything while the form is invalid', () => {
      openForm()
      mockApi('createRefund', {
        method: 'POST',
        url: '/api/refunds',
        response: created,
        status: 201,
      })

      cy.findByRole('button', { name: 'Request refund' }).click()
      cy.findByText('Choose an order').should('be.visible')
      cy.findByText('Enter an amount').should('be.visible')
      cy.findByText('Enter a reason').should('be.visible')

      chooseOrder(/ORD-1011 · Grace Hopper/)
      cy.findByLabelText('Amount').type('60')
      cy.findByLabelText('Reason').type('Too dim')
      cy.findByRole('button', { name: 'Request refund' }).click()
      cy.findByText('Cannot be more than the order total').should('be.visible')

      cy.findByLabelText('Amount').clear().type('-1')
      cy.findByRole('button', { name: 'Request refund' }).click()
      cy.findByText('Must be more than zero').should('be.visible')
      cy.get('@createRefund.all').should('have.length', 0)
    })

    it('should keep what the user typed when the server rejects the refund', () => {
      openForm()
      mockApi('createRefund', {
        method: 'POST',
        url: '/api/refunds',
        response: { message: 'boom' },
        status: 500,
      })

      chooseOrder(/ORD-1010/)
      cy.findByLabelText('Amount').type('10')
      cy.findByLabelText('Reason').type('Late delivery')
      cy.findByRole('button', { name: 'Request refund' }).click()
      cy.wait('@createRefund')

      cy.findByText('Could not request the refund').should('be.visible')
      cy.location('pathname').should('eq', '/refunds/new')
      cy.findByLabelText('Reason').should('have.value', 'Late delivery')
    })
  })
})
