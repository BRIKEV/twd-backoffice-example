import { type Page } from '@playwright/test'

import { expect, test } from '../support/test'

import type { Payment } from '../../src/features/payments/types'
import { mockApi } from '../support/api'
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

const openDialog = async (page: Page) => {
  await mockPayments(page, [cardPayment])
  await mockOpenInvoices(page)
  await page.goto('/payments')

  await page.getByRole('button', { name: 'Record payment' }).click()
  return page.getByRole('dialog', { name: 'Record payment' })
}

const chooseInvoice = async (page: Page, name: RegExp) => {
  await page.getByRole('combobox', { name: 'Invoice' }).click()
  await page.getByRole('option', { name }).click()
}

const chooseMethod = async (page: Page, name: string) => {
  await page.getByRole('combobox', { name: 'Method' }).click()
  await page.getByRole('option', { name }).click()
}

const mockRecord = (page: Page, response: Payment) =>
  mockApi(page, { method: 'POST', url: '/api/payments', response, status: 201 })

const mockMarkPaid = (page: Page) =>
  mockApi(page, {
    method: 'PATCH',
    url: '/api/invoices/12',
    response: { ...sentInvoice, status: 'paid' },
  })

test.describe('Payments', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, users.admin)
  })

  test.describe('Recording a payment', () => {
    test('should record the full amount, mark the invoice as paid and reload the list', async ({
      page,
    }) => {
      const dialog = await openDialog(page)
      const created = await mockRecord(page, recorded)
      const patched = await mockMarkPaid(page)

      await chooseInvoice(page, /INV-2026-012/)
      await expect(dialog.getByLabel('Amount')).toHaveValue('658')
      await chooseMethod(page, 'Card')
      // After saving, the list loads again and shows the new payment.
      const reloaded = await mockPayments(page, [recorded, cardPayment])
      await dialog.getByRole('button', { name: 'Record payment' }).click()
      await expect.poll(() => created.length).toBe(1)
      await expect.poll(() => patched.length).toBe(1)

      const body = created[0].postDataJSON()
      expect(body).toMatchObject({
        invoiceId: 12,
        invoiceNumber: 'INV-2026-012',
        customerName: 'Grace Hopper',
        amount: 658,
        method: 'card',
        status: 'completed',
      })
      expect(body.reference).toMatch(/^PAY-\d{5}$/)
      expect(patched[0].postDataJSON()).toEqual({ status: 'paid' })
      await expect.poll(() => reloaded.length).toBeGreaterThan(0)

      await expect(page.getByText('Payment PAY-55555 recorded')).toBeVisible()
      await expect(page.getByRole('row', { name: /PAY-55555/ })).toBeVisible()
      await expect(page.getByRole('dialog')).toHaveCount(0)
    })

    test('should leave the invoice open when the payment covers only part of it', async ({
      page,
    }) => {
      const dialog = await openDialog(page)
      const created = await mockRecord(page, { ...recorded, amount: 100, reference: 'PAY-66666' })
      const patched = await mockMarkPaid(page)

      await chooseInvoice(page, /INV-2026-012/)
      await dialog.getByLabel('Amount').fill('100')
      await chooseMethod(page, 'Bank transfer')
      await dialog.getByRole('button', { name: 'Record payment' }).click()
      await expect.poll(() => created.length).toBe(1)

      expect(created[0].postDataJSON()).toMatchObject({ amount: 100, method: 'bank_transfer' })
      await expect(page.getByText('Payment PAY-66666 recorded')).toBeVisible()
      expect(patched).toHaveLength(0)
    })

    test('should not send anything while the form is invalid', async ({ page }) => {
      const dialog = await openDialog(page)
      const created = await mockRecord(page, recorded)

      await dialog.getByRole('button', { name: 'Record payment' }).click()
      await expect(dialog.getByText('Choose an invoice')).toBeVisible()
      await expect(dialog.getByText('Enter an amount')).toBeVisible()
      await expect(dialog.getByText('Choose a method')).toBeVisible()

      await chooseInvoice(page, /INV-2026-013/)
      await chooseMethod(page, 'PayPal')
      const amount = dialog.getByLabel('Amount')
      await amount.fill(String(overdueInvoice.amount + 1))
      await dialog.getByRole('button', { name: 'Record payment' }).click()
      await expect(dialog.getByText('Cannot be more than the invoice amount')).toBeVisible()

      await amount.fill('0')
      await dialog.getByRole('button', { name: 'Record payment' }).click()
      await expect(dialog.getByText('Must be more than zero')).toBeVisible()
      expect(created).toHaveLength(0)
    })

    test('should keep the dialog open when the payment cannot be saved', async ({ page }) => {
      const dialog = await openDialog(page)
      const created = await mockApi(page, {
        method: 'POST',
        url: '/api/payments',
        response: { message: 'boom' },
        status: 500,
      })
      const patched = await mockMarkPaid(page)

      await chooseInvoice(page, /INV-2026-012/)
      await chooseMethod(page, 'Card')
      await dialog.getByRole('button', { name: 'Record payment' }).click()
      await expect.poll(() => created.length).toBe(1)

      await expect(page.getByText('Could not record the payment for INV-2026-012')).toBeVisible()
      await expect(dialog).toBeVisible()
      expect(patched).toHaveLength(0)
    })
  })
})
