import { type Page } from '@playwright/test'

import { expect, test } from '../support/test'

import type { Invoice } from '../../src/features/invoices/types'
import { mockApi } from '../support/api'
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

const openInvoice = async (page: Page, invoice: Invoice, payments = [payment]) => {
  await mockInvoice(page, invoice)
  await mockInvoicePayments(page, invoice.id, payments)
  await page.goto(`/invoices/${invoice.id}`)
}

const mockStatusChange = (page: Page, invoice: Invoice, response: Invoice) =>
  mockApi(page, { method: 'PATCH', url: `/api/invoices/${invoice.id}`, response })

test.describe('Invoices', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, users.admin)
  })

  test.describe('Detail', () => {
    test('should show the invoice, a link to its order and its payments', async ({ page }) => {
      await openInvoice(page, paidInvoice)

      const heading = page.getByRole('heading', { name: /INV-2026-004/, level: 1 })
      await expect(heading).toContainText('Paid')
      await expect(page.getByText('Ada Lovelace · Issued 10 Jan 2026')).toBeVisible()
      await expect(page.getByText('10 Feb 2026')).toBeVisible()
      await expect(page.getByRole('link', { name: 'ORD-1004' })).toHaveAttribute(
        'href',
        '/orders/1004',
      )

      const row = page.getByRole('row', { name: /PAY-70001/ })
      await expect(row).toContainText('Card')
      await expect(row).toContainText('€99.00')
      await expect(row).toContainText('12 Jan 2026')
      await expect(row).toContainText('Completed')

      // A paid invoice cannot be sent, paid again or voided.
      await expect(page.getByRole('button', { name: 'Send invoice' })).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Record payment' })).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Void invoice' })).toHaveCount(0)
    })

    test('should say the invoice does not exist when the server answers 404', async ({ page }) => {
      await mockInvoice(page, draftInvoice, 404)
      await mockInvoicePayments(page, draftInvoice.id, [])
      await page.goto('/invoices/1')

      await expect(page.getByRole('heading', { name: 'Invoice not found' })).toBeVisible()
      await expect(page.getByRole('link', { name: 'Back to invoices' })).toBeVisible()
    })

    test('should send a draft invoice', async ({ page }) => {
      await openInvoice(page, draftInvoice, [])
      await expect(page.getByText('No payments yet.')).toBeVisible()
      const calls = await mockStatusChange(page, draftInvoice, { ...draftInvoice, status: 'sent' })

      await page.getByRole('button', { name: 'Send invoice' }).click()
      await expect.poll(() => calls.length).toBe(1)

      expect(calls[0].postDataJSON()).toEqual({ status: 'sent' })
      await expect(page.getByText('INV-2026-001 sent to Ada Lovelace')).toBeVisible()
      const heading = page.getByRole('heading', { name: /INV-2026-001/, level: 1 })
      await expect(heading).toContainText('Sent')
      await expect(page.getByRole('button', { name: 'Record payment' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Send invoice' })).toHaveCount(0)
    })

    test('should record a payment with the chosen method and mark the invoice as paid', async ({
      page,
    }) => {
      await openInvoice(page, overdueInvoice, [])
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
      const created = await mockApi(page, {
        method: 'POST',
        url: '/api/payments',
        response: recorded,
        status: 201,
      })
      const patched = await mockStatusChange(page, overdueInvoice, {
        ...overdueInvoice,
        status: 'paid',
      })

      await page.getByRole('button', { name: 'Record payment' }).click()
      const dialog = page.getByRole('dialog', { name: 'Record payment for INV-2026-003' })
      await expect(dialog).toContainText('€139.50 from Grace Hopper')

      // The method is required.
      await dialog.getByRole('button', { name: 'Record payment' }).click()
      await expect(dialog.getByText('Choose a method')).toBeVisible()
      expect(created).toHaveLength(0)

      await dialog.getByRole('combobox', { name: 'Method' }).click()
      await page.getByRole('option', { name: 'Bank transfer' }).click()
      await dialog.getByRole('button', { name: 'Record payment' }).click()
      await expect.poll(() => created.length).toBe(1)
      await expect.poll(() => patched.length).toBe(1)

      const body = created[0].postDataJSON()
      expect(body).toMatchObject({
        invoiceId: 3,
        invoiceNumber: 'INV-2026-003',
        customerName: 'Grace Hopper',
        amount: 139.5,
        method: 'bank_transfer',
        status: 'completed',
      })
      expect(body.reference).toMatch(/^PAY-\d{5}$/)
      expect(body.paidAt).toEqual(expect.any(String))
      expect(patched[0].postDataJSON()).toEqual({ status: 'paid' })

      await expect(page.getByText('INV-2026-003 is now paid')).toBeVisible()
      await expect(page.getByRole('dialog')).toHaveCount(0)
      const heading = page.getByRole('heading', { name: /INV-2026-003/, level: 1 })
      await expect(heading).toContainText('Paid')
      await expect(page.getByRole('row', { name: /PAY-12345/ })).toContainText('Bank transfer')
    })

    test('should keep the invoice open when the payment cannot be recorded', async ({ page }) => {
      await openInvoice(page, sentInvoice, [])
      const created = await mockApi(page, {
        method: 'POST',
        url: '/api/payments',
        response: { message: 'boom' },
        status: 500,
      })
      const patched = await mockStatusChange(page, sentInvoice, { ...sentInvoice, status: 'paid' })

      await page.getByRole('button', { name: 'Record payment' }).click()
      const dialog = page.getByRole('dialog', { name: 'Record payment for INV-2026-002' })
      await dialog.getByRole('combobox', { name: 'Method' }).click()
      await page.getByRole('option', { name: 'PayPal' }).click()
      await dialog.getByRole('button', { name: 'Record payment' }).click()
      await expect.poll(() => created.length).toBe(1)

      await expect(page.getByText('Could not record the payment for INV-2026-002')).toBeVisible()
      expect(patched).toHaveLength(0)
      await expect(dialog).toBeVisible()
    })

    test('should void an invoice only after the user confirms', async ({ page }) => {
      await openInvoice(page, sentInvoice, [])
      const calls = await mockStatusChange(page, sentInvoice, { ...sentInvoice, status: 'void' })

      await page.getByRole('button', { name: 'Void invoice' }).click()
      const confirm = page.getByRole('alertdialog', { name: 'Void INV-2026-002?' })
      await expect(confirm).toBeVisible()
      await confirm.getByRole('button', { name: 'Keep it' }).click()
      await expect(page.getByRole('alertdialog')).toHaveCount(0)
      expect(calls).toHaveLength(0)

      await page.getByRole('button', { name: 'Void invoice' }).click()
      await confirm.getByRole('button', { name: 'Void invoice' }).click()
      await expect.poll(() => calls.length).toBe(1)

      expect(calls[0].postDataJSON()).toEqual({ status: 'void' })
      await expect(page.getByText('INV-2026-002 voided')).toBeVisible()
      const heading = page.getByRole('heading', { name: /INV-2026-002/, level: 1 })
      await expect(heading).toContainText('Void')
      await expect(page.getByRole('button', { name: 'Record payment' })).toHaveCount(0)
    })
  })
})
