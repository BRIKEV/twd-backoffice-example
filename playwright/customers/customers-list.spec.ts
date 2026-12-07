import { type Page } from '@playwright/test'

import { expect, test } from '../support/test'

import { mockApi } from '../support/api'
import { signInAs, users } from '../support/session'
import { ada, alan, LIST_URL, mockCustomer, mockCustomers } from './customers.mocks'

const created = {
  id: 11,
  name: 'Hedy Lamarr',
  email: 'hedy@example.com',
  company: 'Frequency Hopping Inc',
  phone: '+1 555 0100',
  city: 'Vienna',
  country: 'Austria',
  status: 'active' as const,
  createdAt: '2026-12-06T10:00:00.000Z',
}

const fill = (page: Page, label: string, value: string) =>
  page.getByRole('dialog').getByLabel(label).fill(value)

test.describe('Customers', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, users.admin)
  })

  test.describe('List', () => {
    test('should show the customers by name, ten at a time, with their company, email, city and status', async ({
      page,
    }) => {
      await mockCustomers(page, [ada, alan], { url: LIST_URL })
      await page.goto('/customers')

      const adaRow = page.getByRole('row', { name: /Ada Lovelace/ })
      await expect(adaRow).toContainText('Analytical Engines Ltd')
      await expect(adaRow).toContainText('ada.lovelace@example.com')
      await expect(adaRow).toContainText('Madrid')
      await expect(adaRow).toContainText('Active')
      await expect(page.getByRole('row', { name: /Alan Turing/ })).toContainText('Inactive')
      await expect(page.getByText('Showing 1–2 of 2 customers')).toBeVisible()
    })

    test('should search on the server and keep the term in the URL', async ({ page }) => {
      await mockCustomers(page, [ada, alan])
      await page.goto('/customers')
      await expect(page.getByRole('row', { name: /Ada Lovelace/ })).toBeVisible()

      await mockCustomers(page, [alan], { url: `${LIST_URL}&q=turing` })
      await page.getByLabel('Search customers').fill('turing')
      await page.getByRole('button', { name: 'Search' }).click()

      await expect(page.getByRole('row', { name: /Ada Lovelace/ })).toHaveCount(0)
      await expect(page.getByRole('row', { name: /Alan Turing/ })).toBeVisible()
      await expect(page).toHaveURL(/\/customers\?search=turing/)
    })

    test('should filter by status and keep it in the URL', async ({ page }) => {
      await mockCustomers(page, [ada, alan])
      await page.goto('/customers')
      await expect(page.getByRole('row', { name: /Ada Lovelace/ })).toBeVisible()

      await mockCustomers(page, [alan], { url: `${LIST_URL}&status=inactive` })
      await page.getByRole('combobox', { name: 'Filter by status' }).click()
      await page.getByRole('option', { name: 'Inactive' }).click()

      await expect(page.getByRole('row', { name: /Ada Lovelace/ })).toHaveCount(0)
      await expect(page.getByRole('row', { name: /Alan Turing/ })).toBeVisible()
      await expect(page).toHaveURL(/\/customers\?status=inactive/)
    })

    test('should read the filters from the URL when the page is opened', async ({ page }) => {
      await mockCustomers(page, [ada], { url: `${LIST_URL}&q=ada&status=active` })
      await page.goto('/customers?search=ada&status=active')

      await expect(page.getByRole('row', { name: /Ada Lovelace/ })).toBeVisible()
      await expect(page.getByLabel('Search customers')).toHaveValue('ada')
      await expect(page.getByRole('combobox', { name: 'Filter by status' })).toContainText('Active')
    })

    test('should offer to clear the filters when nothing matches them', async ({ page }) => {
      await mockCustomers(page, [])
      await page.goto('/customers?search=nobody')

      await expect(page.getByText('No customers match your filters')).toBeVisible()

      await mockCustomers(page, [ada], { url: LIST_URL })
      await page.getByRole('button', { name: 'Clear filters' }).click()

      await expect(page.getByRole('row', { name: /Ada Lovelace/ })).toBeVisible()
      await expect(page).toHaveURL(/\/customers$/)
    })

    test('should say there are no customers yet when the list is empty', async ({ page }) => {
      await mockCustomers(page, [])
      await page.goto('/customers')

      await expect(page.getByText('No customers yet')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Clear filters' })).toHaveCount(0)
    })

    test('should show an error when the list fails and load it again on retry', async ({
      page,
    }) => {
      await mockCustomers(page, [], { status: 500 })
      await page.goto('/customers')

      await expect(page.getByRole('alert')).toContainText('Could not load customers')

      await mockCustomers(page, [ada])
      await page.getByRole('button', { name: 'Retry' }).click()

      await expect(page.getByRole('row', { name: /Ada Lovelace/ })).toBeVisible()
      await expect(page.getByRole('alert')).toHaveCount(0)
    })
  })

  test.describe('Creating a customer', () => {
    test('should add an active customer and open it', async ({ page }) => {
      await mockCustomers(page, [ada])
      const calls = await mockApi(page, {
        method: 'POST',
        url: '/api/customers',
        response: created,
        status: 201,
      })
      await mockCustomer(page, created)
      await page.goto('/customers')
      await expect(page.getByRole('row', { name: /Ada Lovelace/ })).toBeVisible()

      await page.getByRole('button', { name: 'New customer' }).click()
      await expect(page.getByRole('dialog', { name: 'New customer' })).toBeVisible()
      await fill(page, 'Name', 'Hedy Lamarr')
      await fill(page, 'Email', 'hedy@example.com')
      await fill(page, 'Company', 'Frequency Hopping Inc')
      await fill(page, 'Phone', '+1 555 0100')
      await fill(page, 'City', 'Vienna')
      await fill(page, 'Country', 'Austria')
      await page.getByRole('button', { name: 'Add customer' }).click()

      await expect.poll(() => calls.length).toBe(1)
      const body = calls[0].postDataJSON()
      expect(body).toMatchObject({
        name: 'Hedy Lamarr',
        email: 'hedy@example.com',
        company: 'Frequency Hopping Inc',
        phone: '+1 555 0100',
        city: 'Vienna',
        country: 'Austria',
        status: 'active',
      })
      expect(typeof body.createdAt).toBe('string')
      await expect(page.getByText('Hedy Lamarr added')).toBeVisible()
      await expect(page).toHaveURL(/\/customers\/11/)
      await expect(page.getByRole('heading', { name: /Hedy Lamarr/, level: 1 })).toBeVisible()
    })

    test('should not send anything while the form is invalid', async ({ page }) => {
      await mockCustomers(page, [ada])
      const calls = await mockApi(page, {
        method: 'POST',
        url: '/api/customers',
        response: created,
        status: 201,
      })
      await page.goto('/customers')
      await expect(page.getByRole('row', { name: /Ada Lovelace/ })).toBeVisible()

      await page.getByRole('button', { name: 'New customer' }).click()
      await fill(page, 'Email', 'not-an-email')
      await page.getByRole('button', { name: 'Add customer' }).click()

      await expect(page.getByText('Enter a name')).toBeVisible()
      await expect(page.getByText('Enter a valid email')).toBeVisible()
      await expect(page.getByText('Enter a country')).toBeVisible()
      await expect(page.getByRole('dialog', { name: 'New customer' })).toBeVisible()
      expect(calls).toHaveLength(0)
    })
  })
})
