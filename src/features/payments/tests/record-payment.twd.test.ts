import { expect, screenDom, screenDomGlobal, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

import type { Payment } from '../types'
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

const openDialog = async () => {
  await mockPayments([cardPayment])
  await mockOpenInvoices()
  await twd.visit('/payments')
  await twd.waitForRequest('getPayments')

  await userEvent.click(await screenDom.findByRole('button', { name: 'Record payment' }))
  await twd.waitForRequest('getOpenInvoices')
  return screenDomGlobal.findByRole('dialog', { name: 'Record payment' })
}

const chooseInvoice = async (name: RegExp) => {
  await userEvent.click(await screenDomGlobal.findByRole('combobox', { name: 'Invoice' }))
  await userEvent.click(await screenDomGlobal.findByRole('option', { name }))
}

const chooseMethod = async (name: string) => {
  await userEvent.click(await screenDomGlobal.findByRole('combobox', { name: 'Method' }))
  await userEvent.click(await screenDomGlobal.findByRole('option', { name }))
}

const mockRecord = (response: Payment) =>
  twd.mockRequest('recordPayment', {
    method: 'POST',
    url: '/api/payments',
    response,
    status: 201,
  })

const mockMarkPaid = () =>
  twd.mockRequest('markPaid', {
    method: 'PATCH',
    url: '/api/invoices/12',
    response: { ...sentInvoice, status: 'paid' },
  })

describe('Payments', () => {
  beforeEach(async () => {
    twd.clearRequestMockRules()
    await signInAs(users.admin)
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  describe('Recording a payment', () => {
    it('should record the full amount, mark the invoice as paid and reload the list', async () => {
      await openDialog()
      await mockRecord(recorded)
      await mockMarkPaid()

      await chooseInvoice(/INV-2026-012/)
      twd.should(await screenDomGlobal.findByLabelText('Amount'), 'have.value', '658')
      await chooseMethod('Card')
      // After saving, the list loads again and shows the new payment.
      await mockPayments([recorded, cardPayment])
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Record payment' }))
      const created = await twd.waitForRequest('recordPayment')
      const patched = await twd.waitForRequest('markPaid')

      expect(created.request).to.deep.include({
        invoiceId: 12,
        invoiceNumber: 'INV-2026-012',
        customerName: 'Grace Hopper',
        amount: 658,
        method: 'card',
        status: 'completed',
      })
      expect(created.request.reference).to.match(/^PAY-\d{5}$/)
      expect(patched.request).to.deep.equal({ status: 'paid' })
      await twd.waitForRequest('getPayments')

      twd.should(await screenDom.findByText('Payment PAY-55555 recorded'), 'be.visible')
      twd.should(await screenDom.findByRole('row', { name: /PAY-55555/ }), 'be.visible')
      expect(screenDomGlobal.queryByRole('dialog')).to.equal(null)
    })

    it('should leave the invoice open when the payment covers only part of it', async () => {
      await openDialog()
      await mockRecord({ ...recorded, amount: 100, reference: 'PAY-66666' })
      await mockMarkPaid()

      await chooseInvoice(/INV-2026-012/)
      const amount = await screenDomGlobal.findByLabelText('Amount')
      await userEvent.clear(amount)
      await userEvent.type(amount, '100')
      await chooseMethod('Bank transfer')
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Record payment' }))
      const created = await twd.waitForRequest('recordPayment')

      expect(created.request).to.deep.include({ amount: 100, method: 'bank_transfer' })
      twd.should(await screenDom.findByText('Payment PAY-66666 recorded'), 'be.visible')
      expect(twd.getRequestCount('markPaid')).to.equal(0)
    })

    it('should not send anything while the form is invalid', async () => {
      await openDialog()
      await mockRecord(recorded)

      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Record payment' }))
      twd.should(await screenDomGlobal.findByText('Choose an invoice'), 'be.visible')
      twd.should(await screenDomGlobal.findByText('Enter an amount'), 'be.visible')
      twd.should(await screenDomGlobal.findByText('Choose a method'), 'be.visible')

      await chooseInvoice(/INV-2026-013/)
      await chooseMethod('PayPal')
      const amount = await screenDomGlobal.findByLabelText('Amount')
      await userEvent.clear(amount)
      await userEvent.type(amount, String(overdueInvoice.amount + 1))
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Record payment' }))
      twd.should(
        await screenDomGlobal.findByText('Cannot be more than the invoice amount'),
        'be.visible',
      )

      await userEvent.clear(amount)
      await userEvent.type(amount, '0')
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Record payment' }))
      twd.should(await screenDomGlobal.findByText('Must be more than zero'), 'be.visible')
      expect(twd.getRequestCount('recordPayment')).to.equal(0)
    })

    it('should keep the dialog open when the payment cannot be saved', async () => {
      await openDialog()
      await twd.mockRequest('recordPayment', {
        method: 'POST',
        url: '/api/payments',
        response: { message: 'boom' },
        status: 500,
      })
      await mockMarkPaid()

      await chooseInvoice(/INV-2026-012/)
      await chooseMethod('Card')
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Record payment' }))
      await twd.waitForRequest('recordPayment')

      twd.should(
        await screenDomGlobal.findByText('Could not record the payment for INV-2026-012'),
        'be.visible',
      )
      twd.should(
        await screenDomGlobal.findByRole('dialog', { name: 'Record payment' }),
        'be.visible',
      )
      expect(twd.getRequestCount('markPaid')).to.equal(0)
    })
  })
})
