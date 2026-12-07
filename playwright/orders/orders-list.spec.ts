import { expect, test } from '../support/test'

import { signInAs, users } from '../support/session'
import {
  draftOrder,
  LIST_URL,
  mockNotes,
  mockOrder,
  mockOrders,
  pendingOrder,
  shippedOrder,
} from './orders.mocks'

test.describe('Orders list', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, users.admin)
  })

  test('should show every order with its customer, status, total and date', async ({ page }) => {
    await mockOrders(page, [draftOrder, shippedOrder])
    await page.goto('/orders')

    const draftRow = page.getByRole('row', { name: /ORD-1001/ })
    await expect(draftRow).toContainText('Ada Lovelace')
    await expect(draftRow).toContainText('Draft')
    await expect(draftRow).toContainText('€588.00')
    await expect(draftRow).toContainText('02 Mar 2026')

    const shippedRow = page.getByRole('row', { name: /ORD-1002/ })
    await expect(shippedRow).toContainText('Grace Hopper')
    await expect(shippedRow).toContainText('Shipped')
    await expect(shippedRow).toContainText('€658.00')

    await expect(page.getByText('Showing 1–2 of 2 orders')).toBeVisible()
  })

  test('should ask the server for the newest orders first, ten at a time', async ({ page }) => {
    await mockOrders(page, [draftOrder], { url: LIST_URL })
    await page.goto('/orders')

    await expect(page.getByRole('row', { name: /ORD-1001/ })).toBeVisible()
  })

  test('should search on the server and keep the term in the URL', async ({ page }) => {
    await mockOrders(page, [draftOrder, shippedOrder])
    await page.goto('/orders')
    await expect(page.getByRole('row', { name: /ORD-1002/ })).toBeVisible()

    await mockOrders(page, [draftOrder], { url: `${LIST_URL}&q=ada` })
    await page.getByLabel('Search orders').fill('ada')
    await page.getByRole('button', { name: 'Search' }).click()

    await expect(page.getByRole('row', { name: /ORD-1002/ })).toHaveCount(0)
    await expect(page.getByRole('row', { name: /ORD-1001/ })).toBeVisible()
    await expect(page).toHaveURL(/\/orders\?search=ada/)
  })

  test('should filter by status', async ({ page }) => {
    await mockOrders(page, [draftOrder, shippedOrder, pendingOrder])
    await page.goto('/orders')
    await expect(page.getByRole('row', { name: /ORD-1001/ })).toBeVisible()

    await mockOrders(page, [shippedOrder], { url: `${LIST_URL}&status=shipped` })
    await page.getByRole('combobox', { name: 'Filter by status' }).click()
    await page.getByRole('option', { name: 'Shipped' }).click()

    await expect(page.getByRole('row', { name: /ORD-1001/ })).toHaveCount(0)
    await expect(page.getByRole('row', { name: /ORD-1002/ })).toBeVisible()
    await expect(page).toHaveURL(/\/orders\?status=shipped/)
  })

  test('should read the filters from the URL when the page is opened', async ({ page }) => {
    await mockOrders(page, [pendingOrder], { url: `${LIST_URL}&q=grace&status=pending` })
    await page.goto('/orders?search=grace&status=pending')

    await expect(page.getByRole('row', { name: /ORD-1003/ })).toBeVisible()
    await expect(page.getByLabel('Search orders')).toHaveValue('grace')
    await expect(page.getByRole('combobox', { name: 'Filter by status' })).toContainText('Pending')
  })

  test('should move between pages', async ({ page }) => {
    await mockOrders(page, [draftOrder], { total: 25 })
    await page.goto('/orders')

    await expect(page.getByText('Page 1 of 3')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Previous' })).toBeDisabled()

    await mockOrders(page, [shippedOrder], { url: '/api/orders?_page=2&_limit=10', total: 25 })
    await page.getByRole('button', { name: 'Next' }).click()

    await expect(page.getByText('Page 2 of 3')).toBeVisible()
    await expect(page.getByText('Showing 11–20 of 25 orders')).toBeVisible()
    await expect(page.getByRole('row', { name: /ORD-1002/ })).toBeVisible()
    await expect(page).toHaveURL(/\/orders\?page=2/)
  })

  test('should say there are no orders yet when the list is empty', async ({ page }) => {
    await mockOrders(page, [])
    await page.goto('/orders')

    await expect(page.getByText('No orders yet')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Clear filters' })).toHaveCount(0)
  })

  test('should offer to clear the filters when nothing matches them', async ({ page }) => {
    await mockOrders(page, [])
    await page.goto('/orders?status=cancelled')

    await expect(page.getByText('No orders match your filters')).toBeVisible()

    await mockOrders(page, [draftOrder], { url: LIST_URL })
    await page.getByRole('button', { name: 'Clear filters' }).click()

    await expect(page.getByRole('row', { name: /ORD-1001/ })).toBeVisible()
  })

  test('should show an error when the list fails and load it again on retry', async ({ page }) => {
    await mockOrders(page, [], { status: 500 })
    await page.goto('/orders')

    await expect(page.getByRole('alert')).toContainText('Could not load orders')

    await mockOrders(page, [draftOrder])
    await page.getByRole('button', { name: 'Retry' }).click()

    await expect(page.getByRole('row', { name: /ORD-1001/ })).toBeVisible()
    await expect(page.getByRole('alert')).toHaveCount(0)
  })

  test('should open an order from its number', async ({ page }) => {
    await mockOrders(page, [draftOrder])
    await mockOrder(page, draftOrder)
    await mockNotes(page, draftOrder.id, [])
    await page.goto('/orders')

    await page.getByRole('link', { name: 'ORD-1001' }).click()

    await expect(page.getByRole('heading', { name: /ORD-1001/, level: 1 })).toBeVisible()
    await expect(page).toHaveURL(/\/orders\/1001/)
  })
})
