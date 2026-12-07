import { expect, screenDom, screenDomGlobal, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

import type { Invoice } from '../types'
import {
  draftInvoice,
  mockInvoice,
  mockInvoicePayments,
  overdueInvoice,
  paidInvoice,
  payment,
  sentInvoice,
} from './invoices.mocks'

const openInvoice = async (invoice: Invoice, payments = [payment]) => {
  await mockInvoice(invoice)
  await mockInvoicePayments(invoice.id, payments)
  await twd.visit(`/invoices/${invoice.id}`)
  await twd.waitForRequests(['getInvoice', 'getInvoicePayments'])
}

const mockStatusChange = (invoice: Invoice, response: Invoice) =>
  twd.mockRequest('changeStatus', {
    method: 'PATCH',
    url: `/api/invoices/${invoice.id}`,
    response,
  })

describe('Invoices', () => {
  beforeEach(async () => {
    twd.clearRequestMockRules()
    await signInAs(users.admin)
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  describe('Detail', () => {
    it('should show the invoice, a link to its order and its payments', async () => {
      await openInvoice(paidInvoice)

      const heading = await screenDom.findByRole('heading', { name: /INV-2026-004/, level: 1 })
      twd.should(heading, 'contain.text', 'Paid')
      twd.should(await screenDom.findByText('Ada Lovelace · Issued 10 Jan 2026'), 'be.visible')
      twd.should(await screenDom.findByText('10 Feb 2026'), 'be.visible')
      const orderLink = await screenDom.findByRole('link', { name: 'ORD-1004' })
      twd.should(orderLink, 'have.attr', 'href', '/orders/1004')

      const row = await screenDom.findByRole('row', { name: /PAY-70001/ })
      twd.should(row, 'contain.text', 'Card')
      twd.should(row, 'contain.text', '€99.00')
      twd.should(row, 'contain.text', '12 Jan 2026')
      twd.should(row, 'contain.text', 'Completed')

      // A paid invoice cannot be sent, paid again or voided.
      expect(screenDom.queryByRole('button', { name: 'Send invoice' })).to.equal(null)
      expect(screenDom.queryByRole('button', { name: 'Record payment' })).to.equal(null)
      expect(screenDom.queryByRole('button', { name: 'Void invoice' })).to.equal(null)
    })

    it('should say the invoice does not exist when the server answers 404', async () => {
      await mockInvoice(draftInvoice, 404)
      await mockInvoicePayments(draftInvoice.id, [])
      await twd.visit('/invoices/1')
      await twd.waitForRequest('getInvoice')

      twd.should(await screenDom.findByRole('heading', { name: 'Invoice not found' }), 'be.visible')
      twd.should(await screenDom.findByRole('link', { name: 'Back to invoices' }), 'be.visible')
    })

    it('should send a draft invoice', async () => {
      await openInvoice(draftInvoice, [])
      twd.should(await screenDom.findByText('No payments yet.'), 'be.visible')
      await mockStatusChange(draftInvoice, { ...draftInvoice, status: 'sent' })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Send invoice' }))
      const rule = await twd.waitForRequest('changeStatus')

      expect(rule.request).to.deep.equal({ status: 'sent' })
      twd.should(await screenDom.findByText('INV-2026-001 sent to Ada Lovelace'), 'be.visible')
      const heading = await screenDom.findByRole('heading', { name: /INV-2026-001/, level: 1 })
      twd.should(heading, 'contain.text', 'Sent')
      twd.should(await screenDom.findByRole('button', { name: 'Record payment' }), 'be.visible')
      expect(screenDom.queryByRole('button', { name: 'Send invoice' })).to.equal(null)
    })

    it('should record a payment with the chosen method and mark the invoice as paid', async () => {
      await openInvoice(overdueInvoice, [])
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
      await twd.mockRequest('recordPayment', {
        method: 'POST',
        url: '/api/payments',
        response: recorded,
        status: 201,
      })
      await mockStatusChange(overdueInvoice, { ...overdueInvoice, status: 'paid' })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Record payment' }))
      const dialog = await screenDomGlobal.findByRole('dialog', {
        name: 'Record payment for INV-2026-003',
      })
      twd.should(dialog, 'contain.text', '€139.50 from Grace Hopper')

      // The method is required.
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Record payment' }))
      twd.should(await screenDomGlobal.findByText('Choose a method'), 'be.visible')
      expect(twd.getRequestCount('recordPayment')).to.equal(0)

      await userEvent.click(await screenDomGlobal.findByRole('combobox', { name: 'Method' }))
      await userEvent.click(await screenDomGlobal.findByRole('option', { name: 'Bank transfer' }))
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Record payment' }))
      const created = await twd.waitForRequest('recordPayment')
      const patched = await twd.waitForRequest('changeStatus')

      expect(created.request).to.deep.include({
        invoiceId: 3,
        invoiceNumber: 'INV-2026-003',
        customerName: 'Grace Hopper',
        amount: 139.5,
        method: 'bank_transfer',
        status: 'completed',
      })
      expect(created.request.reference).to.match(/^PAY-\d{5}$/)
      expect(created.request.paidAt).to.be.a('string')
      expect(patched.request).to.deep.equal({ status: 'paid' })

      twd.should(await screenDom.findByText('INV-2026-003 is now paid'), 'be.visible')
      await twd.waitFor(() => {
        expect(screenDomGlobal.queryByRole('dialog')).to.equal(null)
      })
      const heading = await screenDom.findByRole('heading', { name: /INV-2026-003/, level: 1 })
      twd.should(heading, 'contain.text', 'Paid')
      twd.should(
        await screenDom.findByRole('row', { name: /PAY-12345/ }),
        'contain.text',
        'Bank transfer',
      )
    })

    it('should keep the invoice open when the payment cannot be recorded', async () => {
      await openInvoice(sentInvoice, [])
      await twd.mockRequest('recordPayment', {
        method: 'POST',
        url: '/api/payments',
        response: { message: 'boom' },
        status: 500,
      })
      await mockStatusChange(sentInvoice, { ...sentInvoice, status: 'paid' })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Record payment' }))
      await userEvent.click(await screenDomGlobal.findByRole('combobox', { name: 'Method' }))
      await userEvent.click(await screenDomGlobal.findByRole('option', { name: 'PayPal' }))
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Record payment' }))
      await twd.waitForRequest('recordPayment')

      twd.should(
        await screenDomGlobal.findByText('Could not record the payment for INV-2026-002'),
        'be.visible',
      )
      expect(twd.getRequestCount('changeStatus')).to.equal(0)
      twd.should(
        await screenDomGlobal.findByRole('dialog', { name: 'Record payment for INV-2026-002' }),
        'be.visible',
      )
    })

    it('should void an invoice only after the user confirms', async () => {
      await openInvoice(sentInvoice, [])
      await mockStatusChange(sentInvoice, { ...sentInvoice, status: 'void' })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Void invoice' }))
      twd.should(
        await screenDomGlobal.findByRole('alertdialog', { name: 'Void INV-2026-002?' }),
        'be.visible',
      )
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Keep it' }))
      await twd.waitFor(() => {
        expect(screenDomGlobal.queryByRole('alertdialog')).to.equal(null)
      })
      expect(twd.getRequestCount('changeStatus')).to.equal(0)

      await userEvent.click(await screenDom.findByRole('button', { name: 'Void invoice' }))
      await screenDomGlobal.findByRole('alertdialog', { name: 'Void INV-2026-002?' })
      // The page behind the dialog is aria-hidden, so the only "Void invoice" is the confirm button.
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Void invoice' }))
      const rule = await twd.waitForRequest('changeStatus')

      expect(rule.request).to.deep.equal({ status: 'void' })
      twd.should(await screenDom.findByText('INV-2026-002 voided'), 'be.visible')
      const heading = await screenDom.findByRole('heading', { name: /INV-2026-002/, level: 1 })
      twd.should(heading, 'contain.text', 'Void')
      expect(screenDom.queryByRole('button', { name: 'Record payment' })).to.equal(null)
    })
  })
})
