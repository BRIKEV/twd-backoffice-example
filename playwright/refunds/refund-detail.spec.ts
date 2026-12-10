import { type Page } from '@playwright/test'

import { expect, test } from '../support/test'

import type { Refund } from '../../src/features/refunds/types'
import { mockApi } from '../support/api'
import { signInAs, users } from '../support/session'
import { approvedRefund, mockRefund, rejectedRefund, requestedRefund } from './refunds.mocks'

const openRefund = async (page: Page, refund: Refund) => {
  await mockRefund(page, refund)
  await page.goto(`/refunds/${refund.id}`)
}

const mockChange = (
  page: Page,
  refund: Refund,
  response: Refund | { message: string },
  status = 200,
) => mockApi(page, { method: 'PATCH', url: `/api/refunds/${refund.id}`, response, status })

test.describe('Refunds', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, users.admin)
  })

  test.describe('Detail', () => {
    test('should show the refund, its order and why it was rejected', async ({ page }) => {
      await openRefund(page, rejectedRefund)

      const heading = page.getByRole('heading', { name: /REF-23/, level: 1 })
      await expect(heading).toContainText('Rejected')
      await expect(page.getByText('Alan Turing · Requested 20 Jan 2026')).toBeVisible()
      await expect(page.getByRole('link', { name: 'ORD-1012' })).toHaveAttribute(
        'href',
        '/orders/1012',
      )
      await expect(page.getByText('€30.00')).toBeVisible()
      await expect(page.getByText('Outside the 30-day return window.')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Approve' })).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Mark as refunded' })).toHaveCount(0)
    })

    test('should say the refund does not exist when the server answers 404', async ({ page }) => {
      await mockRefund(page, requestedRefund, 404)
      await page.goto('/refunds/21')

      await expect(page.getByRole('heading', { name: 'Refund not found' })).toBeVisible()
      await expect(page.getByRole('link', { name: 'Back to refunds' })).toBeVisible()
    })

    test('should approve a requested refund', async ({ page }) => {
      await openRefund(page, requestedRefund)
      const calls = await mockChange(page, requestedRefund, {
        ...requestedRefund,
        status: 'approved',
      })

      await page.getByRole('button', { name: 'Approve' }).click()
      await expect.poll(() => calls.length).toBe(1)

      expect(calls[0].postDataJSON()).toEqual({ status: 'approved' })
      await expect(page.getByText('REF-21 approved')).toBeVisible()
      const heading = page.getByRole('heading', { name: /REF-21/, level: 1 })
      await expect(heading).toContainText('Approved')
      await expect(page.getByRole('button', { name: 'Mark as refunded' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Reject' })).toHaveCount(0)
    })

    test('should reject a refund only with a note', async ({ page }) => {
      await openRefund(page, requestedRefund)
      const calls = await mockChange(page, requestedRefund, {
        ...requestedRefund,
        status: 'rejected',
        rejectionNote: 'Damage caused by the customer.',
      })

      await page.getByRole('button', { name: 'Reject' }).click()
      const dialog = page.getByRole('dialog', { name: 'Reject REF-21?' })
      await dialog.getByRole('button', { name: 'Reject refund' }).click()
      await expect(dialog.getByText('Explain why the refund is rejected')).toBeVisible()
      expect(calls).toHaveLength(0)

      await dialog.getByLabel('Rejection note').fill('Damage caused by the customer.')
      await dialog.getByRole('button', { name: 'Reject refund' }).click()
      await expect.poll(() => calls.length).toBe(1)

      expect(calls[0].postDataJSON()).toEqual({
        status: 'rejected',
        rejectionNote: 'Damage caused by the customer.',
      })
      await expect(page.getByText('REF-21 rejected')).toBeVisible()
      await expect(page.getByRole('dialog')).toHaveCount(0)
      const heading = page.getByRole('heading', { name: /REF-21/, level: 1 })
      await expect(heading).toContainText('Rejected')
      await expect(page.getByText('Damage caused by the customer.')).toBeVisible()
    })

    test('should mark an approved refund as refunded', async ({ page }) => {
      await openRefund(page, approvedRefund)
      const calls = await mockChange(page, approvedRefund, {
        ...approvedRefund,
        status: 'refunded',
      })

      await page.getByRole('button', { name: 'Mark as refunded' }).click()
      await expect.poll(() => calls.length).toBe(1)

      expect(calls[0].postDataJSON()).toEqual({ status: 'refunded' })
      await expect(page.getByText('REF-22 refunded')).toBeVisible()
      const heading = page.getByRole('heading', { name: /REF-22/, level: 1 })
      await expect(heading).toContainText('Refunded')
      await expect(page.getByRole('button', { name: 'Mark as refunded' })).toHaveCount(0)
    })

    test('should keep the status and tell the user when the change fails', async ({ page }) => {
      await openRefund(page, approvedRefund)
      const calls = await mockChange(page, approvedRefund, { message: 'boom' }, 500)

      await page.getByRole('button', { name: 'Mark as refunded' }).click()
      await expect.poll(() => calls.length).toBe(1)

      await expect(page.getByText('Could not update REF-22')).toBeVisible()
      const heading = page.getByRole('heading', { name: /REF-22/, level: 1 })
      await expect(heading).toContainText('Approved')
    })
  })
})
