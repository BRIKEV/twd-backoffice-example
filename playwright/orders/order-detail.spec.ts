import { type Page } from '@playwright/test'

import { expect, test } from '../support/test'

import { mockApi } from '../support/api'
import { signInAs, users } from '../support/session'
import {
  draftOrder,
  mockNotes,
  mockOrder,
  mockOrders,
  notes,
  pendingOrder,
  shippedOrder,
} from './orders.mocks'

const openOrder = async (page: Page, order = draftOrder, orderNotes = notes) => {
  await mockOrder(page, order)
  await mockNotes(page, order.id, orderNotes)
  await page.goto(`/orders/${order.id}`)
}

const orderHeading = (page: Page, name: RegExp) => page.getByRole('heading', { name, level: 1 })

test.describe('Order detail', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, users.admin)
  })

  test.describe('Showing an order', () => {
    test('should show the customer, every line and the total', async ({ page }) => {
      await openOrder(page)

      await expect(orderHeading(page, /ORD-1001/)).toContainText('Draft')
      await expect(page.getByText('Ada Lovelace · 02 Mar 2026')).toBeVisible()

      await expect(page.getByRole('row', { name: /Standing desk/ })).toContainText('€489.00')
      const mouse = page.getByRole('row', { name: /Wireless mouse/ })
      await expect(mouse).toContainText('2')
      await expect(mouse).toContainText('€99.00')
      await expect(page.getByRole('row', { name: /Total/ })).toContainText('€588.00')
    })

    test('should list the notes of the order', async ({ page }) => {
      await openOrder(page)

      const list = page.getByRole('list', { name: 'Notes' })
      await expect(list).toContainText('Customer asked for delivery before Friday.')
      await expect(list).toContainText('Sofia · 02 Mar 2026')
    })

    test('should say when an order has no notes', async ({ page }) => {
      await openOrder(page, draftOrder, [])

      await expect(page.getByText('No notes yet.')).toBeVisible()
    })

    test('should say the order does not exist when the server answers 404', async ({ page }) => {
      await mockOrder(page, draftOrder, 404)
      await page.goto('/orders/1001')

      await expect(page.getByRole('heading', { name: 'Order not found' })).toBeVisible()
      await expect(page.getByRole('link', { name: 'Back to orders' })).toBeVisible()
    })

    test('should show an error for any other failure', async ({ page }) => {
      await mockOrder(page, draftOrder, 500)
      await page.goto('/orders/1001')

      await expect(page.getByRole('alert')).toContainText('Could not load the order')
    })
  })

  test.describe('Moving an order forward', () => {
    test('should submit a draft and show it as pending', async ({ page }) => {
      await openOrder(page)
      const calls = await mockApi(page, {
        method: 'PATCH',
        url: '/api/orders/1001',
        response: { ...draftOrder, status: 'pending' },
      })

      await page.getByRole('button', { name: 'Submit order' }).click()

      await expect.poll(() => calls.length).toBe(1)
      expect(calls[0].postDataJSON()).toEqual({ status: 'pending' })
      await expect(page.getByText('ORD-1001 is now pending')).toBeVisible()
      await expect(orderHeading(page, /ORD-1001/)).toContainText('Pending')
      await expect(page.getByRole('button', { name: 'Mark as paid' })).toBeVisible()
      await expect(page.getByRole('link', { name: 'Edit' })).toHaveCount(0)
    })

    test('should mark a pending order as paid', async ({ page }) => {
      await openOrder(page, pendingOrder, [])
      const calls = await mockApi(page, {
        method: 'PATCH',
        url: '/api/orders/1003',
        response: { ...pendingOrder, status: 'paid' },
      })

      await page.getByRole('button', { name: 'Mark as paid' }).click()

      await expect.poll(() => calls.length).toBe(1)
      expect(calls[0].postDataJSON()).toEqual({ status: 'paid' })
      await expect(page.getByRole('button', { name: 'Mark as shipped' })).toBeVisible()
    })

    test('should keep the status and tell the user when the change fails', async ({ page }) => {
      await openOrder(page, pendingOrder, [])
      await mockApi(page, {
        method: 'PATCH',
        url: '/api/orders/1003',
        response: { message: 'Payment provider down' },
        status: 502,
      })

      await page.getByRole('button', { name: 'Mark as paid' }).click()

      await expect(page.getByText('Could not update ORD-1003')).toBeVisible()
      await expect(orderHeading(page, /ORD-1003/)).toContainText('Pending')
    })

    test('should offer no actions on a shipped order', async ({ page }) => {
      await openOrder(page, shippedOrder, [])

      await expect(orderHeading(page, /ORD-1002/)).toBeVisible()
      await expect(page.getByRole('button', { name: 'Cancel order' })).toHaveCount(0)
      await expect(page.getByRole('button', { name: 'Delete' })).toHaveCount(0)
      await expect(page.getByRole('link', { name: 'Edit' })).toHaveCount(0)
      await expect(page.getByRole('button', { name: /Mark as/ })).toHaveCount(0)
    })
  })

  test.describe('Cancelling and deleting', () => {
    test('should cancel an order only after the user confirms', async ({ page }) => {
      await openOrder(page, pendingOrder, [])
      const calls = await mockApi(page, {
        method: 'PATCH',
        url: '/api/orders/1003',
        response: { ...pendingOrder, status: 'cancelled' },
      })

      await page.getByRole('button', { name: 'Cancel order' }).click()
      await expect(page.getByRole('alertdialog', { name: 'Cancel ORD-1003?' })).toBeVisible()
      await page.getByRole('button', { name: 'Keep it' }).click()
      await expect(page.getByRole('alertdialog')).toHaveCount(0)
      expect(calls).toHaveLength(0)

      await page.getByRole('button', { name: 'Cancel order' }).click()
      const confirm = page.getByRole('alertdialog', { name: 'Cancel ORD-1003?' })
      await expect(confirm).toBeVisible()
      await confirm.getByRole('button', { name: 'Cancel order' }).click()

      await expect.poll(() => calls.length).toBe(1)
      expect(calls[0].postDataJSON()).toEqual({ status: 'cancelled' })
      await expect(orderHeading(page, /ORD-1003/)).toContainText('Cancelled')
    })

    test('should delete a draft and go back to the list', async ({ page }) => {
      await openOrder(page)
      const calls = await mockApi(page, {
        method: 'DELETE',
        url: '/api/orders/1001',
        response: {},
      })
      await mockOrders(page, [shippedOrder])

      await page.getByRole('button', { name: 'Delete' }).click()
      await page.getByRole('button', { name: 'Delete order' }).click()

      await expect.poll(() => calls.length).toBe(1)
      await expect(page.getByText('ORD-1001 deleted')).toBeVisible()
      await expect(page).toHaveURL(/\/orders$/)
      await expect(page.getByRole('row', { name: /ORD-1002/ })).toBeVisible()
    })

    test('should stay on the order when the delete fails', async ({ page }) => {
      await openOrder(page)
      const calls = await mockApi(page, {
        method: 'DELETE',
        url: '/api/orders/1001',
        response: { message: 'Locked' },
        status: 409,
      })

      await page.getByRole('button', { name: 'Delete' }).click()
      await page.getByRole('button', { name: 'Delete order' }).click()

      await expect.poll(() => calls.length).toBe(1)
      await expect(page.getByText('Could not delete ORD-1001')).toBeVisible()
      await expect(page).toHaveURL(/\/orders\/1001/)
    })
  })

  test.describe('Notes', () => {
    test('should add a note and show it in the list', async ({ page }) => {
      await openOrder(page, draftOrder, [])
      await expect(page.getByText('No notes yet.')).toBeVisible()
      const added = {
        id: 2,
        orderId: 1001,
        author: 'You',
        body: 'Gift wrap requested.',
        createdAt: '2026-03-03T08:00:00.000Z',
      }
      const calls = await mockApi(page, {
        method: 'POST',
        url: '/api/orders/1001/notes',
        response: added,
        status: 201,
      })

      const addButton = page.getByRole('button', { name: 'Add note' })
      await expect(addButton).toBeDisabled()
      await page.getByLabel('Add a note').fill('  Gift wrap requested.  ')
      await mockNotes(page, 1001, [added])
      await addButton.click()

      await expect.poll(() => calls.length).toBe(1)
      expect(calls[0].postDataJSON()).toMatchObject({ body: 'Gift wrap requested.', author: 'You' })
      await expect(page.getByRole('list', { name: 'Notes' })).toContainText('Gift wrap requested.')
      await expect(page.getByLabel('Add a note')).toHaveValue('')
    })

    test('should keep the text when the note cannot be saved', async ({ page }) => {
      await openOrder(page, draftOrder, [])
      await expect(page.getByText('No notes yet.')).toBeVisible()
      const calls = await mockApi(page, {
        method: 'POST',
        url: '/api/orders/1001/notes',
        response: { message: 'boom' },
        status: 500,
      })

      await page.getByLabel('Add a note').fill('Call back tomorrow')
      await page.getByRole('button', { name: 'Add note' }).click()

      await expect.poll(() => calls.length).toBe(1)
      await expect(page.getByText('Could not add the note. Try again.')).toBeVisible()
      await expect(page.getByLabel('Add a note')).toHaveValue('Call back tomorrow')
    })
  })
})
