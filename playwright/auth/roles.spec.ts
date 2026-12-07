import { type Page } from '@playwright/test'

import { expect, test } from '../support/test'

import { draftOrder, mockNotes, mockOrder, mockOrders } from '../orders/orders.mocks'
import { signInAs, users } from '../support/session'
import { inTransit, mockInvoices, mockShipments } from './auth.mocks'

const openDraft = async (page: Page) => {
  await mockOrder(page, draftOrder)
  await mockNotes(page, draftOrder.id, [])
  await page.goto('/orders/1001')
  return page.getByRole('heading', { name: /ORD-1001/, level: 1 })
}

test.describe('Roles', () => {
  test('should show only the areas of the role in the sidebar', async ({ page }) => {
    await signInAs(page, users.support)
    await mockOrders(page, [draftOrder])
    await page.goto('/orders')
    await expect(page.getByRole('row', { name: /ORD-1001/ })).toBeVisible()

    const nav = page.getByRole('navigation', { name: 'Main' })
    await expect(nav).toContainText('Orders')
    await expect(nav).toContainText('Tickets')
    await expect(nav).not.toContainText('Invoices')
    await expect(nav).not.toContainText('Products')
    await expect(nav).not.toContainText('Shipments')
  })

  test('should not open a page outside the areas of the role', async ({ page }) => {
    await signInAs(page, users.support)
    const invoices = await mockInvoices(page, [])

    await page.goto('/invoices')

    await expect(
      page.getByRole('heading', { name: "You don't have access to this page" }),
    ).toBeVisible()
    await expect(page.getByText(/Your role \(Support\) cannot open it/)).toBeVisible()
    expect(invoices).toHaveLength(0)
  })

  test('should send each role from the root to its own home page', async ({ page }) => {
    await signInAs(page, users.logistics)
    const shipments = await mockShipments(page, [inTransit])

    await page.goto('/')
    await expect.poll(() => shipments.length).toBeGreaterThan(0)

    await expect(page).toHaveURL('/shipments')
  })

  test('should let finance read orders without creating, changing or deleting them', async ({
    page,
  }) => {
    await signInAs(page, users.finance)
    await mockOrders(page, [draftOrder])
    await page.goto('/orders')

    await expect(page.getByRole('row', { name: /ORD-1001/ })).toBeVisible()
    await expect(page.getByRole('link', { name: 'New order' })).toHaveCount(0)

    await expect(await openDraft(page)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Submit order' })).toHaveCount(0)
    await expect(page.getByRole('link', { name: 'Edit' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Cancel order' })).toHaveCount(0)
    await expect(page.getByRole('button', { name: 'Delete' })).toHaveCount(0)
  })

  test('should not let finance open the new order form', async ({ page }) => {
    await signInAs(page, users.finance)

    await page.goto('/orders/new')

    await expect(
      page.getByRole('heading', { name: "You don't have access to this page" }),
    ).toBeVisible()
  })

  test('should let sales change a draft but not delete it', async ({ page }) => {
    await signInAs(page, users.sales)

    await expect(await openDraft(page)).toBeVisible()
    await expect(page.getByRole('button', { name: 'Submit order' })).toBeVisible()
    await expect(page.getByRole('link', { name: 'Edit' })).toBeVisible()
    await expect(page.getByRole('button', { name: 'Delete' })).toHaveCount(0)
  })
})
