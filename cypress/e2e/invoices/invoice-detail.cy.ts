import type { Invoice } from '../../../src/features/invoices/types'
import { mockApi } from '../../support/api'
import { signInAs, users } from '../../support/session'
import {
  draftInvoice,
  mockInvoice,
  mockInvoicePayments,
  overdueInvoice,
  paidInvoice,
  payment,
  sentInvoice,
} from './invoices.mocks'

const openInvoice = (invoice: Invoice, payments = [payment]) => {
  mockInvoice(invoice)
  mockInvoicePayments(invoice.id, payments)
  cy.visit(`/invoices/${invoice.id}`)
  cy.wait(['@getInvoice', '@getInvoicePayments'])
}

const mockStatusChange = (invoice: Invoice, response: Invoice) =>
  mockApi('changeStatus', { method: 'PATCH', url: `/api/invoices/${invoice.id}`, response })

describe('Invoices', () => {
  beforeEach(() => {
    signInAs(users.admin)
  })

  describe('Detail', () => {
    it('should show the invoice, a link to its order and its payments', () => {
      openInvoice(paidInvoice)

      cy.findByRole('heading', { name: /INV-2026-004/, level: 1 }).should('contain.text', 'Paid')
      cy.findByText('Ada Lovelace · Issued 10 Jan 2026').should('be.visible')
      cy.findByText('10 Feb 2026').should('be.visible')
      cy.findByRole('link', { name: 'ORD-1004' }).should('have.attr', 'href', '/orders/1004')

      cy.findByRole('row', { name: /PAY-70001/ })
        .should('contain.text', 'Card')
        .and('contain.text', '€99.00')
        .and('contain.text', '12 Jan 2026')
        .and('contain.text', 'Completed')

      // A paid invoice cannot be sent, paid again or voided.
      cy.findByRole('button', { name: 'Send invoice' }).should('not.exist')
      cy.findByRole('button', { name: 'Record payment' }).should('not.exist')
      cy.findByRole('button', { name: 'Void invoice' }).should('not.exist')
    })

    it('should say the invoice does not exist when the server answers 404', () => {
      mockInvoice(draftInvoice, 404)
      mockInvoicePayments(draftInvoice.id, [])
      cy.visit('/invoices/1')
      cy.wait('@getInvoice')

      cy.findByRole('heading', { name: 'Invoice not found' }).should('be.visible')
      cy.findByRole('link', { name: 'Back to invoices' }).should('be.visible')
    })

    it('should send a draft invoice', () => {
      openInvoice(draftInvoice, [])
      cy.findByText('No payments yet.').should('be.visible')
      mockStatusChange(draftInvoice, { ...draftInvoice, status: 'sent' })

      cy.findByRole('button', { name: 'Send invoice' }).click()
      cy.wait('@changeStatus').its('request.body').should('deep.equal', { status: 'sent' })

      cy.findByText('INV-2026-001 sent to Ada Lovelace').should('be.visible')
      cy.findByRole('heading', { name: /INV-2026-001/, level: 1 }).should('contain.text', 'Sent')
      cy.findByRole('button', { name: 'Record payment' }).should('be.visible')
      cy.findByRole('button', { name: 'Send invoice' }).should('not.exist')
    })

    it('should record a payment with the chosen method and mark the invoice as paid', () => {
      openInvoice(overdueInvoice, [])
      const recorded = {
        ...payment,
        id: 8,
        invoiceId: 3,
        invoiceNumber: 'INV-2026-003',
        customerName: 'Grace Hopper',
        amount: 139.5,
        method: 'bank_transfer' as const,
        reference: 'PAY-12345',
        paidAt: '2026-12-06T10:00:00.000Z',
      }
      mockApi('recordPayment', {
        method: 'POST',
        url: '/api/payments',
        response: recorded,
        status: 201,
      })
      mockStatusChange(overdueInvoice, { ...overdueInvoice, status: 'paid' })

      cy.findByRole('button', { name: 'Record payment' }).click()
      cy.findByRole('dialog', { name: 'Record payment for INV-2026-003' }).should(
        'contain.text',
        '€139.50 from Grace Hopper',
      )

      // The method is required.
      cy.findByRole('button', { name: 'Record payment' }).click()
      cy.findByText('Choose a method').should('be.visible')
      cy.get('@recordPayment.all').should('have.length', 0)

      cy.findByRole('combobox', { name: 'Method' }).click()
      cy.findByRole('option', { name: 'Bank transfer' }).click()
      cy.findByRole('button', { name: 'Record payment' }).click()
      cy.wait('@recordPayment')
        .its('request.body')
        .should((body) => {
          expect(body).to.deep.include({
            invoiceId: 3,
            invoiceNumber: 'INV-2026-003',
            customerName: 'Grace Hopper',
            amount: 139.5,
            method: 'bank_transfer',
            status: 'completed',
          })
          expect(body.reference).to.match(/^PAY-\d{5}$/)
          expect(body.paidAt).to.be.a('string')
        })
      cy.wait('@changeStatus').its('request.body').should('deep.equal', { status: 'paid' })

      cy.findByText('INV-2026-003 is now paid').should('be.visible')
      cy.findByRole('dialog').should('not.exist')
      cy.findByRole('heading', { name: /INV-2026-003/, level: 1 }).should('contain.text', 'Paid')
      cy.findByRole('row', { name: /PAY-12345/ }).should('contain.text', 'Bank transfer')
    })

    it('should keep the invoice open when the payment cannot be recorded', () => {
      openInvoice(sentInvoice, [])
      mockApi('recordPayment', {
        method: 'POST',
        url: '/api/payments',
        response: { message: 'boom' },
        status: 500,
      })
      mockStatusChange(sentInvoice, { ...sentInvoice, status: 'paid' })

      cy.findByRole('button', { name: 'Record payment' }).click()
      cy.findByRole('combobox', { name: 'Method' }).click()
      cy.findByRole('option', { name: 'PayPal' }).click()
      cy.findByRole('button', { name: 'Record payment' }).click()
      cy.wait('@recordPayment')

      cy.findByText('Could not record the payment for INV-2026-002').should('be.visible')
      cy.get('@changeStatus.all').should('have.length', 0)
      cy.findByRole('dialog', { name: 'Record payment for INV-2026-002' }).should('be.visible')
    })

    it('should void an invoice only after the user confirms', () => {
      openInvoice(sentInvoice, [])
      mockStatusChange(sentInvoice, { ...sentInvoice, status: 'void' })

      cy.findByRole('button', { name: 'Void invoice' }).click()
      cy.findByRole('alertdialog', { name: 'Void INV-2026-002?' }).should('be.visible')
      cy.findByRole('button', { name: 'Keep it' }).click()
      cy.findByRole('alertdialog').should('not.exist')
      cy.get('@changeStatus.all').should('have.length', 0)

      cy.findByRole('button', { name: 'Void invoice' }).click()
      cy.findByRole('alertdialog', { name: 'Void INV-2026-002?' }).should('be.visible')
      // The page behind the dialog is aria-hidden, so the only "Void invoice" is the confirm button.
      cy.findByRole('button', { name: 'Void invoice' }).click()
      cy.wait('@changeStatus').its('request.body').should('deep.equal', { status: 'void' })

      cy.findByText('INV-2026-002 voided').should('be.visible')
      cy.findByRole('heading', { name: /INV-2026-002/, level: 1 }).should('contain.text', 'Void')
      cy.findByRole('button', { name: 'Record payment' }).should('not.exist')
    })
  })
})
