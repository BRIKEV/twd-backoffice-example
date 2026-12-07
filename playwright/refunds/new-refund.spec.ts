import { type Page } from '@playwright/test'

import { expect, test } from '../support/test'

import type { Refund } from '../../src/features/refunds/types'
import { mockApi } from '../support/api'
import { signInAs, users } from '../support/session'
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

const openForm = async (page: Page) => {
  const calls = await mockRefundableOrders(page)
  await page.goto('/refunds/new')
  await expect.poll(() => calls.length).toBeGreaterThan(0)
}

const chooseOrder = async (page: Page, name: RegExp) => {
  await page.getByRole('combobox', { name: 'Order' }).click()
  await page.getByRole('option', { name }).click()
}

test.describe('Refunds', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, users.admin)
  })

  test.describe('Requesting a refund', () => {
    test('should request a refund for a paid order and open it', async ({ page }) => {
      await openForm(page)
      const calls = await mockApi(page, {
        method: 'POST',
        url: '/api/refunds',
        response: created,
        status: 201,
      })
      await mockRefund(page, created)

      await chooseOrder(page, /ORD-1010 · Ada Lovelace/)
      await expect(page.getByText('Order total €274.00')).toBeVisible()
      await page.getByLabel('Amount').fill('25')
      await page.getByLabel('Reason').fill('  Cables missing from the box  ')
      await page.getByRole('button', { name: 'Request refund' }).click()
      await expect.poll(() => calls.length).toBe(1)

      const body = calls[0].postDataJSON()
      expect(body).toMatchObject({
        orderId: 1010,
        customerName: 'Ada Lovelace',
        amount: 25,
        reason: 'Cables missing from the box',
        status: 'requested',
      })
      expect(body.requestedAt).toEqual(expect.any(String))
      await expect(page.getByText('REF-31 requested')).toBeVisible()
      await expect(page).toHaveURL(/\/refunds\/31/)
      const heading = page.getByRole('heading', { name: /REF-31/, level: 1 })
      await expect(heading).toContainText('Requested')
    })

    test('should not send anything while the form is invalid', async ({ page }) => {
      await openForm(page)
      const calls = await mockApi(page, {
        method: 'POST',
        url: '/api/refunds',
        response: created,
        status: 201,
      })

      await page.getByRole('button', { name: 'Request refund' }).click()
      await expect(page.getByText('Choose an order')).toBeVisible()
      await expect(page.getByText('Enter an amount')).toBeVisible()
      await expect(page.getByText('Enter a reason')).toBeVisible()

      await chooseOrder(page, /ORD-1011 · Grace Hopper/)
      await page.getByLabel('Amount').fill('60')
      await page.getByLabel('Reason').fill('Too dim')
      await page.getByRole('button', { name: 'Request refund' }).click()
      await expect(page.getByText('Cannot be more than the order total')).toBeVisible()

      await page.getByLabel('Amount').fill('-1')
      await page.getByRole('button', { name: 'Request refund' }).click()
      await expect(page.getByText('Must be more than zero')).toBeVisible()
      expect(calls).toHaveLength(0)
    })

    test('should keep what the user typed when the server rejects the refund', async ({ page }) => {
      await openForm(page)
      const calls = await mockApi(page, {
        method: 'POST',
        url: '/api/refunds',
        response: { message: 'boom' },
        status: 500,
      })

      await chooseOrder(page, /ORD-1010/)
      await page.getByLabel('Amount').fill('10')
      await page.getByLabel('Reason').fill('Late delivery')
      await page.getByRole('button', { name: 'Request refund' }).click()
      await expect.poll(() => calls.length).toBe(1)

      await expect(page.getByText('Could not request the refund')).toBeVisible()
      await expect(page).toHaveURL(/\/refunds\/new/)
      await expect(page.getByLabel('Reason')).toHaveValue('Late delivery')
    })
  })
})
