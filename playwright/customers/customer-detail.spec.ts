import { type Page } from '@playwright/test'

import { expect, test } from '../support/test'

import { mockApi } from '../support/api'
import { signInAs, users } from '../support/session'
import { ada, adaOrders, alan, mockCustomer, mockCustomerOrders } from './customers.mocks'

const openCustomer = async (page: Page, customer = ada, orders = adaOrders) => {
  await mockCustomer(page, customer)
  await mockCustomerOrders(page, customer.id, orders)
  await page.goto(`/customers/${customer.id}`)
}

const customerHeading = (page: Page, name: RegExp) => page.getByRole('heading', { name, level: 1 })

test.describe('Customers', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, users.admin)
  })

  test.describe('Detail', () => {
    test('should show the contact details in the overview', async ({ page }) => {
      await openCustomer(page)

      await expect(customerHeading(page, /Ada Lovelace/)).toContainText('Active')
      await expect(
        page.getByText('Analytical Engines Ltd · Customer since 05 Jan 2025'),
      ).toBeVisible()
      await expect(page.getByRole('tab', { name: 'Overview', selected: true })).toBeVisible()
      await expect(page.getByText('ada.lovelace@example.com')).toBeVisible()
      await expect(page.getByText('+34 600 100 200')).toBeVisible()
      await expect(page.getByText('Madrid, Spain')).toBeVisible()
    })

    test('should list the orders of the customer, newest first, in the orders tab', async ({
      page,
    }) => {
      await openCustomer(page)

      await page.getByRole('tab', { name: 'Orders' }).click()

      await expect(page.getByRole('table', { name: 'Customer orders' })).toBeVisible()
      const paid = page.getByRole('row', { name: /ORD-1003/ })
      await expect(paid).toContainText('Paid')
      await expect(paid).toContainText('€489.00')
      await expect(paid).toContainText('02 Jan 2026')
      await expect(page.getByRole('row', { name: /ORD-1007/ })).toContainText('€99.00')
      await expect(page.getByRole('link', { name: 'ORD-1003' })).toHaveAttribute(
        'href',
        '/orders/1003',
      )
    })

    test('should say when the customer has no orders', async ({ page }) => {
      await openCustomer(page, alan, [])

      await page.getByRole('tab', { name: 'Orders' }).click()

      await expect(page.getByText('This customer has no orders yet')).toBeVisible()
    })

    test('should say the customer does not exist when the server answers 404', async ({ page }) => {
      await mockCustomer(page, ada, 404)
      await page.goto('/customers/1')

      await expect(page.getByRole('heading', { name: 'Customer not found' })).toBeVisible()
      await expect(page.getByRole('link', { name: 'Back to customers' })).toBeVisible()
    })

    test('should show an error for any other failure', async ({ page }) => {
      await mockCustomer(page, ada, 500)
      await page.goto('/customers/1')

      await expect(page.getByRole('alert')).toContainText('Could not load the customer')
    })
  })

  test.describe('Changing a customer', () => {
    test('should edit the contact details in a dialog', async ({ page }) => {
      await openCustomer(page)
      const saved = { ...ada, city: 'Seville' }
      const calls = await mockApi(page, {
        method: 'PATCH',
        url: '/api/customers/1',
        response: saved,
      })

      await page.getByRole('button', { name: 'Edit' }).click()
      const dialog = page.getByRole('dialog', { name: 'Edit Ada Lovelace' })
      await expect(dialog).toBeVisible()
      await expect(dialog.getByLabel('Email')).toHaveValue(ada.email)
      await dialog.getByLabel('City').fill('Seville')
      await dialog.getByRole('button', { name: 'Save changes' }).click()

      await expect.poll(() => calls.length).toBe(1)
      expect(calls[0].postDataJSON()).toEqual({
        name: 'Ada Lovelace',
        email: 'ada.lovelace@example.com',
        company: 'Analytical Engines Ltd',
        phone: '+34 600 100 200',
        city: 'Seville',
        country: 'Spain',
      })
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(page.getByText('Ada Lovelace saved')).toBeVisible()
      await expect(page.getByText('Seville, Spain')).toBeVisible()
    })

    test('should deactivate an active customer', async ({ page }) => {
      await openCustomer(page)
      const calls = await mockApi(page, {
        method: 'PATCH',
        url: '/api/customers/1',
        response: { ...ada, status: 'inactive' },
      })

      await page.getByRole('button', { name: 'Deactivate' }).click()

      await expect.poll(() => calls.length).toBe(1)
      expect(calls[0].postDataJSON()).toEqual({ status: 'inactive' })
      await expect(page.getByText('Ada Lovelace deactivated')).toBeVisible()
      await expect(customerHeading(page, /Ada Lovelace/)).toContainText('Inactive')
      await expect(page.getByRole('button', { name: 'Activate' })).toBeVisible()
    })

    test('should activate an inactive customer', async ({ page }) => {
      await openCustomer(page, alan)
      const calls = await mockApi(page, {
        method: 'PATCH',
        url: '/api/customers/3',
        response: { ...alan, status: 'active' },
      })

      await page.getByRole('button', { name: 'Activate' }).click()

      await expect.poll(() => calls.length).toBe(1)
      expect(calls[0].postDataJSON()).toEqual({ status: 'active' })
      await expect(page.getByRole('button', { name: 'Deactivate' })).toBeVisible()
    })

    test('should keep the status and tell the user when the change fails', async ({ page }) => {
      await openCustomer(page)
      const calls = await mockApi(page, {
        method: 'PATCH',
        url: '/api/customers/1',
        response: { message: 'boom' },
        status: 500,
      })

      await page.getByRole('button', { name: 'Deactivate' }).click()

      await expect.poll(() => calls.length).toBe(1)
      await expect(page.getByText('Could not update Ada Lovelace')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Deactivate' })).toBeVisible()
    })
  })
})
