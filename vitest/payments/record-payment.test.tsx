import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import type { Payment } from '@/features/payments/types'

import { mockApi } from '../support/api'
import { renderApp } from '../support/render'
import { signInAs, users } from '../support/session'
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
  mockPayments([cardPayment])
  mockOpenInvoices()
  const { user } = renderApp('/payments')

  await user.click(await screen.findByRole('button', { name: 'Record payment' }))
  const dialog = await screen.findByRole('dialog', { name: 'Record payment' })
  return { dialog, user }
}

const chooseInvoice = async (user: UserEvent, name: RegExp) => {
  await user.click(screen.getByRole('combobox', { name: 'Invoice' }))
  await user.click(await screen.findByRole('option', { name }))
}

const chooseMethod = async (user: UserEvent, name: string) => {
  await user.click(screen.getByRole('combobox', { name: 'Method' }))
  await user.click(await screen.findByRole('option', { name }))
}

const mockRecord = (response: Payment) =>
  mockApi({ method: 'POST', url: '/api/payments', response, status: 201 })

const mockMarkPaid = () =>
  mockApi({
    method: 'PATCH',
    url: '/api/invoices/12',
    response: { ...sentInvoice, status: 'paid' },
  })

describe('Payments', () => {
  beforeEach(async () => {
    await signInAs(users.admin)
  })

  describe('Recording a payment', () => {
    it('should record the full amount, mark the invoice as paid and reload the list', async () => {
      const { dialog, user } = await openDialog()
      const created = mockRecord(recorded)
      const patched = mockMarkPaid()

      await chooseInvoice(user, /INV-2026-012/)
      expect(within(dialog).getByLabelText('Amount')).toHaveValue(658)
      await chooseMethod(user, 'Card')
      // After saving, the list loads again and shows the new payment.
      mockPayments([recorded, cardPayment])
      await user.click(within(dialog).getByRole('button', { name: 'Record payment' }))

      // Sonner fades a toast in: wait until it is shown.
      await waitFor(() => expect(screen.getByText('Payment PAY-55555 recorded')).toBeVisible())
      expect(created).toHaveLength(1)
      expect(created[0].body).toMatchObject({
        invoiceId: 12,
        invoiceNumber: 'INV-2026-012',
        customerName: 'Grace Hopper',
        amount: 658,
        method: 'card',
        status: 'completed',
      })
      expect((created[0].body as Payment).reference).toMatch(/^PAY-\d{5}$/)
      expect(patched).toHaveLength(1)
      expect(patched[0].body).toEqual({ status: 'paid' })

      expect(await screen.findByRole('row', { name: /PAY-55555/ })).toBeVisible()
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
    })

    it('should leave the invoice open when the payment covers only part of it', async () => {
      const { dialog, user } = await openDialog()
      const created = mockRecord({ ...recorded, amount: 100, reference: 'PAY-66666' })
      const patched = mockMarkPaid()

      await chooseInvoice(user, /INV-2026-012/)
      const amount = within(dialog).getByLabelText('Amount')
      await user.clear(amount)
      await user.type(amount, '100')
      await chooseMethod(user, 'Bank transfer')
      await user.click(within(dialog).getByRole('button', { name: 'Record payment' }))

      await waitFor(() => expect(screen.getByText('Payment PAY-66666 recorded')).toBeVisible())
      expect(created).toHaveLength(1)
      expect(created[0].body).toMatchObject({ amount: 100, method: 'bank_transfer' })
      expect(patched).toHaveLength(0)
    })

    it('should not send anything while the form is invalid', async () => {
      const { dialog, user } = await openDialog()
      const created = mockRecord(recorded)
      const submit = within(dialog).getByRole('button', { name: 'Record payment' })

      await user.click(submit)
      expect(await within(dialog).findByText('Choose an invoice')).toBeVisible()
      expect(within(dialog).getByText('Enter an amount')).toBeVisible()
      expect(within(dialog).getByText('Choose a method')).toBeVisible()

      await chooseInvoice(user, /INV-2026-013/)
      await chooseMethod(user, 'PayPal')
      const amount = within(dialog).getByLabelText('Amount')
      await user.clear(amount)
      await user.type(amount, String(overdueInvoice.amount + 1))
      await user.click(submit)
      expect(
        await within(dialog).findByText('Cannot be more than the invoice amount'),
      ).toBeVisible()

      await user.clear(amount)
      await user.type(amount, '0')
      await user.click(submit)
      expect(await within(dialog).findByText('Must be more than zero')).toBeVisible()
      expect(created).toHaveLength(0)
    })

    it('should keep the dialog open when the payment cannot be saved', async () => {
      const { dialog, user } = await openDialog()
      const created = mockApi({
        method: 'POST',
        url: '/api/payments',
        response: { message: 'boom' },
        status: 500,
      })
      const patched = mockMarkPaid()

      await chooseInvoice(user, /INV-2026-012/)
      await chooseMethod(user, 'Card')
      await user.click(within(dialog).getByRole('button', { name: 'Record payment' }))

      await waitFor(() =>
        expect(screen.getByText('Could not record the payment for INV-2026-012')).toBeVisible(),
      )
      expect(created).toHaveLength(1)
      expect(screen.getByRole('dialog', { name: 'Record payment' })).toBeVisible()
      expect(patched).toHaveLength(0)
    })
  })
})
