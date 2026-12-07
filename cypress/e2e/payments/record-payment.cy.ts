import type { Payment } from '../../../src/features/payments/types'
import { mockApi } from '../../support/api'
import { signInAs, users } from '../../support/session'
import {
  cardPayment,
  mockOpenInvoices,
  mockPayments,
  overdueInvoice,
  sentInvoice,
} from './payments.mocks'

const recorded: Payment = {
  id: 24,
  invoiceId: 12,
  invoiceNumber: 'INV-2026-012',
  customerName: 'Grace Hopper',
  amount: 658,
  method: 'card',
  status: 'completed',
  paidAt: '2026-12-06T10:00:00.000Z',
  reference: 'PAY-55555',
}

const openDialog = () => {
  mockPayments([cardPayment])
  mockOpenInvoices()
  cy.visit('/payments')
  cy.wait('@getPayments')

  cy.findByRole('button', { name: 'Record payment' }).click()
  cy.wait('@getOpenInvoices')
  cy.findByRole('dialog', { name: 'Record payment' }).should('be.visible')
}

const chooseInvoice = (name: RegExp) => {
  cy.findByRole('combobox', { name: 'Invoice' }).click()
  // Radix opens the list over the trigger, so the first option sits where the trigger was clicked,
  // and Radix ignores a pointerup within 10px of that pointerdown: click the option off-centre.
  cy.findByRole('option', { name }).click('right')
}

const chooseMethod = (name: string) => {
  cy.findByRole('combobox', { name: 'Method' }).click()
  // Radix opens the list over the trigger, so the first option sits where the trigger was clicked,
  // and Radix ignores a pointerup within 10px of that pointerdown: click the option off-centre.
  cy.findByRole('option', { name }).click('right')
}

const mockRecord = (response: Payment) =>
  mockApi('recordPayment', { method: 'POST', url: '/api/payments', response, status: 201 })

const mockMarkPaid = () =>
  mockApi('markPaid', {
    method: 'PATCH',
    url: '/api/invoices/12',
    response: { ...sentInvoice, status: 'paid' },
  })

describe('Payments', () => {
  beforeEach(() => {
    signInAs(users.admin)
  })

  describe('Recording a payment', () => {
    it('should record the full amount, mark the invoice as paid and reload the list', () => {
      openDialog()
      mockRecord(recorded)
      mockMarkPaid()

      chooseInvoice(/INV-2026-012/)
      cy.findByLabelText('Amount').should('have.value', '658')
      chooseMethod('Card')
      // After saving, the list loads again and shows the new payment.
      mockPayments([recorded, cardPayment])
      cy.findByRole('button', { name: 'Record payment' }).click()
      cy.wait('@recordPayment')
        .its('request.body')
        .should((body) => {
          expect(body).to.deep.include({
            invoiceId: 12,
            invoiceNumber: 'INV-2026-012',
            customerName: 'Grace Hopper',
            amount: 658,
            method: 'card',
            status: 'completed',
          })
          expect(body.reference).to.match(/^PAY-\d{5}$/)
        })
      cy.wait('@markPaid').its('request.body').should('deep.equal', { status: 'paid' })
      cy.wait('@getPayments')

      cy.findByText('Payment PAY-55555 recorded').should('be.visible')
      cy.findByRole('row', { name: /PAY-55555/ }).should('be.visible')
      cy.findByRole('dialog').should('not.exist')
    })

    it('should leave the invoice open when the payment covers only part of it', () => {
      openDialog()
      mockRecord({ ...recorded, amount: 100, reference: 'PAY-66666' })
      mockMarkPaid()

      chooseInvoice(/INV-2026-012/)
      cy.findByLabelText('Amount').clear().type('100')
      chooseMethod('Bank transfer')
      cy.findByRole('button', { name: 'Record payment' }).click()
      cy.wait('@recordPayment')
        .its('request.body')
        .should('deep.include', { amount: 100, method: 'bank_transfer' })

      cy.findByText('Payment PAY-66666 recorded').should('be.visible')
      cy.get('@markPaid.all').should('have.length', 0)
    })

    it('should not send anything while the form is invalid', () => {
      openDialog()
      mockRecord(recorded)

      cy.findByRole('button', { name: 'Record payment' }).click()
      cy.findByText('Choose an invoice').should('be.visible')
      cy.findByText('Enter an amount').should('be.visible')
      cy.findByText('Choose a method').should('be.visible')

      chooseInvoice(/INV-2026-013/)
      chooseMethod('PayPal')
      cy.findByLabelText('Amount')
        .clear()
        .type(String(overdueInvoice.amount + 1))
      cy.findByRole('button', { name: 'Record payment' }).click()
      cy.findByText('Cannot be more than the invoice amount').should('be.visible')

      cy.findByLabelText('Amount').clear().type('0')
      cy.findByRole('button', { name: 'Record payment' }).click()
      cy.findByText('Must be more than zero').should('be.visible')
      cy.get('@recordPayment.all').should('have.length', 0)
    })

    it('should keep the dialog open when the payment cannot be saved', () => {
      openDialog()
      mockApi('recordPayment', {
        method: 'POST',
        url: '/api/payments',
        response: { message: 'boom' },
        status: 500,
      })
      mockMarkPaid()

      chooseInvoice(/INV-2026-012/)
      chooseMethod('Card')
      cy.findByRole('button', { name: 'Record payment' }).click()
      cy.wait('@recordPayment')

      cy.findByText('Could not record the payment for INV-2026-012').should('be.visible')
      cy.findByRole('dialog', { name: 'Record payment' }).should('be.visible')
      cy.get('@markPaid.all').should('have.length', 0)
    })
  })
})
