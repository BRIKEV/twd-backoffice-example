import { type Page } from '@playwright/test'

import { expect, test } from '../support/test'

import { mockApi } from '../support/api'
import { signInAs, users } from '../support/session'
import { draftOrder, mockCustomers, mockNotes, mockOrder, shippedOrder } from './orders.mocks'

const created = {
  id: 1033,
  customerId: 2,
  customerName: 'Grace Hopper',
  status: 'draft',
  createdAt: '2026-12-06T10:00:00.000Z',
  lines: [
    { product: 'USB-C dock', quantity: 2, unitPrice: 189 },
    { product: 'Desk lamp', quantity: 1, unitPrice: 59.9 },
  ],
}

const fillLine = async (
  page: Page,
  position: number,
  product: string,
  quantity: string,
  price: string,
) => {
  const inputs = page.getByRole('group', { name: `Line ${position}` }).locator('input')
  await inputs.nth(0).fill(product)
  await inputs.nth(1).fill(quantity)
  await inputs.nth(2).fill(price)
}

const chooseCustomer = async (page: Page, name: string) => {
  await page.getByRole('combobox', { name: 'Customer' }).click()
  await page.getByRole('option', { name }).click()
}

test.describe('Order form', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, users.admin)
  })

  test.describe('Creating an order', () => {
    test('should create a draft with every line and open it', async ({ page }) => {
      await mockCustomers(page)
      const calls = await mockApi(page, {
        method: 'POST',
        url: '/api/orders',
        response: created,
        status: 201,
      })
      await mockOrder(page, created as typeof draftOrder)
      await mockNotes(page, created.id, [])
      await page.goto('/orders/new')

      await chooseCustomer(page, 'Grace Hopper')
      await fillLine(page, 1, 'USB-C dock', '2', '189')
      await page.getByRole('button', { name: 'Add line' }).click()
      await fillLine(page, 2, 'Desk lamp', '1', '59.90')
      await expect(page.getByText('€437.90')).toBeVisible()

      await page.getByRole('button', { name: 'Create order' }).click()

      await expect.poll(() => calls.length).toBe(1)
      const body = calls[0].postDataJSON()
      expect(body).toMatchObject({ customerId: 2, customerName: 'Grace Hopper', status: 'draft' })
      expect(body.lines).toEqual(created.lines)
      await expect(page.getByText('ORD-1033 created')).toBeVisible()
      await expect(page).toHaveURL(/\/orders\/1033/)
      await expect(page.getByRole('heading', { name: /ORD-1033/, level: 1 })).toBeVisible()
    })

    test('should not send anything while the form is invalid', async ({ page }) => {
      await mockCustomers(page)
      const calls = await mockApi(page, {
        method: 'POST',
        url: '/api/orders',
        response: created,
        status: 201,
      })
      await page.goto('/orders/new')

      await fillLine(page, 1, ' ', '0', '-5')
      await page.getByRole('button', { name: 'Create order' }).click()

      await expect(page.getByText('Choose a customer')).toBeVisible()
      await expect(page.getByText('Enter a product')).toBeVisible()
      await expect(page.getByText('At least 1')).toBeVisible()
      await expect(page.getByText('Cannot be negative')).toBeVisible()
      expect(calls).toHaveLength(0)
    })

    test('should add and remove lines but always keep one', async ({ page }) => {
      await mockCustomers(page)
      await page.goto('/orders/new')

      await expect(page.getByRole('button', { name: 'Remove line 1' })).toBeDisabled()
      await page.getByRole('button', { name: 'Add line' }).click()
      await page.getByRole('button', { name: 'Add line' }).click()
      await expect(page.getByRole('group', { name: /^Line / })).toHaveCount(3)

      await page.getByRole('button', { name: 'Remove line 2' }).click()
      await expect(page.getByRole('group', { name: /^Line / })).toHaveCount(2)
      await expect(page.getByRole('button', { name: 'Remove line 1' })).toBeEnabled()
    })

    test('should keep what the user typed when the server rejects the order', async ({ page }) => {
      await mockCustomers(page)
      const calls = await mockApi(page, {
        method: 'POST',
        url: '/api/orders',
        response: { message: 'boom' },
        status: 500,
      })
      await page.goto('/orders/new')

      await chooseCustomer(page, 'Ada Lovelace')
      await fillLine(page, 1, 'Whiteboard', '1', '89')
      await page.getByRole('button', { name: 'Create order' }).click()

      await expect.poll(() => calls.length).toBe(1)
      await expect(page.getByText('Could not create the order')).toBeVisible()
      await expect(page).toHaveURL(/\/orders\/new/)
      await expect(page.getByLabel('Product')).toHaveValue('Whiteboard')
    })
  })

  test.describe('Editing an order', () => {
    test('should load the draft, save the changes and go back to it', async ({ page }) => {
      await mockCustomers(page)
      await mockOrder(page, draftOrder)
      await mockNotes(page, draftOrder.id, [])
      const saved = {
        ...draftOrder,
        lines: [
          { product: 'Standing desk', quantity: 3, unitPrice: 489 },
          { product: 'Wireless mouse', quantity: 2, unitPrice: 49.5 },
        ],
      }
      const calls = await mockApi(page, {
        method: 'PATCH',
        url: '/api/orders/1001',
        response: saved,
      })
      await page.goto('/orders/1001/edit')

      await expect(page.getByRole('heading', { name: 'Edit ORD-1001' })).toBeVisible()
      await expect(page.getByRole('combobox', { name: 'Customer' })).toContainText('Ada Lovelace')
      await expect(page.getByText('€588.00')).toBeVisible()

      await fillLine(page, 1, 'Standing desk', '3', '489')
      await expect(page.getByText('€1,566.00')).toBeVisible()
      // After saving, the detail page loads the order again and gets the saved version.
      await mockOrder(page, saved)
      await page.getByRole('button', { name: 'Save changes' }).click()

      await expect.poll(() => calls.length).toBe(1)
      expect(calls[0].postDataJSON()).toEqual({
        customerId: 1,
        customerName: 'Ada Lovelace',
        lines: saved.lines,
      })
      await expect(page.getByText('ORD-1001 saved')).toBeVisible()
      await expect(page).toHaveURL(/\/orders\/1001/)
      await expect(page.getByRole('row', { name: /Total/ })).toContainText('€1,566.00')
    })

    test('should refuse to edit an order that is no longer a draft', async ({ page }) => {
      await mockCustomers(page)
      await mockOrder(page, shippedOrder)
      await page.goto('/orders/1002/edit')

      await expect(
        page.getByRole('heading', { name: 'ORD-1002 can no longer be edited' }),
      ).toBeVisible()
      await expect(page.getByRole('button', { name: 'Save changes' })).toHaveCount(0)
    })
  })
})
