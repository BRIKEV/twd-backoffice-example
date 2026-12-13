import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import type { Invoice } from '@/features/invoices/types'

import { mockApi } from '../support/api'
import { renderApp } from '../support/render'
import { signInAs, users } from '../support/session'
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
  return renderApp(`/invoices/${invoice.id}`)
}

const mockStatusChange = (invoice: Invoice, response: Invoice) =>
  mockApi({ method: 'PATCH', url: `/api/invoices/${invoice.id}`, response })

const invoiceHeading = (name: RegExp) => screen.findByRole('heading', { name, level: 1 })

describe('Invoices', () => {
  beforeEach(async () => {
    await signInAs(users.admin)
  })

  describe('Detail', () => {
    it('should show the invoice, a link to its order and its payments', async () => {
      openInvoice(paidInvoice)

      expect(await invoiceHeading(/INV-2026-004/)).toHaveTextContent('Paid')
      expect(screen.getByText('Ada Lovelace · Issued 10 Jan 2026')).toBeVisible()
      expect(screen.getByText('10 Feb 2026')).toBeVisible()
      expect(screen.getByRole('link', { name: 'ORD-1004' })).toHaveAttribute('href', '/orders/1004')

      const row = await screen.findByRole('row', { name: /PAY-70001/ })
      expect(row).toHaveTextContent('Card')
      expect(row).toHaveTextContent('€99.00')
      expect(row).toHaveTextContent('12 Jan 2026')
      expect(row).toHaveTextContent('Completed')

      // A paid invoice cannot be sent, paid again or voided.
      expect(screen.queryByRole('button', { name: 'Send invoice' })).toBeNull()
      expect(screen.queryByRole('button', { name: 'Record payment' })).toBeNull()
      expect(screen.queryByRole('button', { name: 'Void invoice' })).toBeNull()
    })

    it('should say the invoice does not exist when the server answers 404', async () => {
      mockInvoice(draftInvoice, 404)
      mockInvoicePayments(draftInvoice.id, [])
      renderApp('/invoices/1')

      await waitFor(() =>
        expect(screen.getByRole('heading', { name: 'Invoice not found' })).toBeVisible(),
      )
      expect(screen.getByRole('link', { name: 'Back to invoices' })).toBeVisible()
    })

    it('should send a draft invoice', async () => {
      const { user } = openInvoice(draftInvoice, [])
      await waitFor(() => expect(screen.getByText('No payments yet.')).toBeVisible())
      const calls = mockStatusChange(draftInvoice, { ...draftInvoice, status: 'sent' })

      await user.click(screen.getByRole('button', { name: 'Send invoice' }))

      await waitFor(() =>
        expect(screen.getByText('INV-2026-001 sent to Ada Lovelace')).toBeVisible(),
      )
      expect(calls).toHaveLength(1)
      expect(calls[0].body).toEqual({ status: 'sent' })
      expect(await invoiceHeading(/INV-2026-001/)).toHaveTextContent('Sent')
      expect(screen.getByRole('button', { name: 'Record payment' })).toBeVisible()
      expect(screen.queryByRole('button', { name: 'Send invoice' })).toBeNull()
    })

    it('should record a payment with the chosen method and mark the invoice as paid', async () => {
      const { user } = openInvoice(overdueInvoice, [])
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
      const created = mockApi({
        method: 'POST',
        url: '/api/payments',
        response: recorded,
        status: 201,
      })
      const patched = mockStatusChange(overdueInvoice, { ...overdueInvoice, status: 'paid' })

      await user.click(await screen.findByRole('button', { name: 'Record payment' }))
      const dialog = await screen.findByRole('dialog', { name: 'Record payment for INV-2026-003' })
      expect(dialog).toHaveTextContent('€139.50 from Grace Hopper')

      // The method is required.
      await user.click(within(dialog).getByRole('button', { name: 'Record payment' }))
      await waitFor(() => expect(within(dialog).getByText('Choose a method')).toBeVisible())
      expect(created).toHaveLength(0)

      await user.click(within(dialog).getByRole('combobox', { name: 'Method' }))
      await user.click(await screen.findByRole('option', { name: 'Bank transfer' }))
      await user.click(within(dialog).getByRole('button', { name: 'Record payment' }))

      await waitFor(() => expect(screen.getByText('INV-2026-003 is now paid')).toBeVisible())
      expect(created).toHaveLength(1)
      expect(created[0].body).toMatchObject({
        invoiceId: 3,
        invoiceNumber: 'INV-2026-003',
        customerName: 'Grace Hopper',
        amount: 139.5,
        method: 'bank_transfer',
        status: 'completed',
        reference: expect.stringMatching(/^PAY-\d{5}$/),
        paidAt: expect.any(String),
      })
      expect(patched).toHaveLength(1)
      expect(patched[0].body).toEqual({ status: 'paid' })

      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      expect(await invoiceHeading(/INV-2026-003/)).toHaveTextContent('Paid')
      expect(await screen.findByRole('row', { name: /PAY-12345/ })).toHaveTextContent(
        'Bank transfer',
      )
    })

    it('should keep the invoice open when the payment cannot be recorded', async () => {
      const { user } = openInvoice(sentInvoice, [])
      const created = mockApi({
        method: 'POST',
        url: '/api/payments',
        response: { message: 'boom' },
        status: 500,
      })
      const patched = mockStatusChange(sentInvoice, { ...sentInvoice, status: 'paid' })

      await user.click(await screen.findByRole('button', { name: 'Record payment' }))
      const dialog = await screen.findByRole('dialog', { name: 'Record payment for INV-2026-002' })
      await user.click(within(dialog).getByRole('combobox', { name: 'Method' }))
      await user.click(await screen.findByRole('option', { name: 'PayPal' }))
      await user.click(within(dialog).getByRole('button', { name: 'Record payment' }))

      await waitFor(() =>
        expect(screen.getByText('Could not record the payment for INV-2026-002')).toBeVisible(),
      )
      expect(created).toHaveLength(1)
      expect(patched).toHaveLength(0)
      expect(screen.getByRole('dialog', { name: 'Record payment for INV-2026-002' })).toBeVisible()
    })

    it('should void an invoice only after the user confirms', async () => {
      const { user } = openInvoice(sentInvoice, [])
      const calls = mockStatusChange(sentInvoice, { ...sentInvoice, status: 'void' })

      await user.click(await screen.findByRole('button', { name: 'Void invoice' }))
      const confirm = await screen.findByRole('alertdialog', { name: 'Void INV-2026-002?' })
      await waitFor(() => expect(confirm).toBeVisible())
      await user.click(within(confirm).getByRole('button', { name: 'Keep it' }))
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
      expect(calls).toHaveLength(0)

      await user.click(screen.getByRole('button', { name: 'Void invoice' }))
      const again = await screen.findByRole('alertdialog', { name: 'Void INV-2026-002?' })
      await user.click(within(again).getByRole('button', { name: 'Void invoice' }))

      await waitFor(() => expect(screen.getByText('INV-2026-002 voided')).toBeVisible())
      expect(calls).toHaveLength(1)
      expect(calls[0].body).toEqual({ status: 'void' })
      expect(await invoiceHeading(/INV-2026-002/)).toHaveTextContent('Void')
      expect(screen.queryByRole('button', { name: 'Record payment' })).toBeNull()
    })
  })
})
