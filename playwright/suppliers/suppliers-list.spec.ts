import { expect, test } from '../support/test'

import { mockApi } from '../support/api'
import { signInAs, users } from '../support/session'
import {
  LIST_URL,
  lisbon,
  mockSupplier,
  mockSupplierProducts,
  mockSuppliers,
  nordic,
} from './suppliers.mocks'

const created = {
  id: 7,
  name: 'Atlas Office Supply',
  contactName: 'Nadia Benali',
  email: 'nadia@atlas.example.com',
  phone: '+00 555 7000',
  country: 'Morocco',
  active: true,
}

test.describe('Suppliers', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, users.admin)
  })

  test.describe('List', () => {
    test('should show the suppliers by name with their contact, email, country and status', async ({
      page,
    }) => {
      await mockSuppliers(page, [lisbon, nordic], { url: LIST_URL })
      await page.goto('/suppliers')

      const nordicRow = page.getByRole('row', { name: /Nordic Furniture AB/ })
      await expect(nordicRow).toContainText('Astrid Lindqvist')
      await expect(nordicRow).toContainText('astrid@nordic.example.com')
      await expect(nordicRow).toContainText('Sweden')
      await expect(nordicRow).toContainText('Active')
      await expect(page.getByRole('row', { name: /Lisbon Paper Works/ })).toContainText('Inactive')
      await expect(page.getByText('Showing 1–2 of 2 suppliers')).toBeVisible()
    })

    test('should search on the server and keep the term in the URL', async ({ page }) => {
      await mockSuppliers(page, [lisbon, nordic])
      await page.goto('/suppliers')
      await expect(page.getByRole('row', { name: /Lisbon Paper Works/ })).toBeVisible()

      await mockSuppliers(page, [nordic], { url: `${LIST_URL}&q=nordic` })
      await page.getByLabel('Search suppliers').fill('nordic')
      await page.getByRole('button', { name: 'Search' }).click()

      await expect(page.getByRole('row', { name: /Lisbon Paper Works/ })).toHaveCount(0)
      await expect(page.getByRole('row', { name: /Nordic Furniture AB/ })).toBeVisible()
      await expect(page).toHaveURL(/\/suppliers\?search=nordic/)
    })

    test('should ask for inactive suppliers only when filtering by inactive', async ({ page }) => {
      await mockSuppliers(page, [lisbon, nordic])
      await page.goto('/suppliers')
      await expect(page.getByRole('row', { name: /Nordic Furniture AB/ })).toBeVisible()

      await mockSuppliers(page, [lisbon], { url: `${LIST_URL}&active=false` })
      await page.getByRole('combobox', { name: 'Filter by status' }).click()
      await page.getByRole('option', { name: 'Inactive' }).click()

      await expect(page.getByRole('row', { name: /Nordic Furniture AB/ })).toHaveCount(0)
      await expect(page.getByRole('row', { name: /Lisbon Paper Works/ })).toBeVisible()
      await expect(page).toHaveURL(/\/suppliers\?status=inactive/)
    })

    test('should read the active filter from the URL when the page is opened', async ({ page }) => {
      await mockSuppliers(page, [nordic], { url: `${LIST_URL}&active=true` })
      await page.goto('/suppliers?status=active')

      await expect(page.getByRole('row', { name: /Nordic Furniture AB/ })).toBeVisible()
      await expect(page.getByRole('combobox', { name: 'Filter by status' })).toContainText('Active')
    })

    test('should say there are no suppliers yet when the list is empty', async ({ page }) => {
      await mockSuppliers(page, [])
      await page.goto('/suppliers')

      await expect(page.getByText('No suppliers yet')).toBeVisible()
    })

    test('should show an error when the list fails and load it again on retry', async ({
      page,
    }) => {
      await mockSuppliers(page, [], { status: 500 })
      await page.goto('/suppliers')

      await expect(page.getByRole('alert')).toContainText('Could not load suppliers')

      await mockSuppliers(page, [nordic])
      await page.getByRole('button', { name: 'Retry' }).click()

      await expect(page.getByRole('row', { name: /Nordic Furniture AB/ })).toBeVisible()
      await expect(page.getByRole('alert')).toHaveCount(0)
    })
  })

  test.describe('Creating a supplier', () => {
    test('should add an active supplier and open it', async ({ page }) => {
      await mockSuppliers(page, [nordic])
      const calls = await mockApi(page, {
        method: 'POST',
        url: '/api/suppliers',
        response: created,
        status: 201,
      })
      await mockSupplier(page, created)
      await mockSupplierProducts(page, created.id, [])
      await page.goto('/suppliers')

      await page.getByRole('button', { name: 'New supplier' }).click()
      const dialog = page.getByRole('dialog', { name: 'New supplier' })
      await expect(dialog).toBeVisible()
      await dialog.getByLabel('Name', { exact: true }).fill('Atlas Office Supply')
      await dialog.getByLabel('Contact name').fill('Nadia Benali')
      await dialog.getByLabel('Email').fill('nadia@atlas.example.com')
      await dialog.getByLabel('Phone').fill('+00 555 7000')
      await dialog.getByLabel('Country').fill('Morocco')
      await dialog.getByRole('button', { name: 'Add supplier' }).click()

      await expect.poll(() => calls.length).toBe(1)
      expect(calls[0].postDataJSON()).toEqual({
        name: 'Atlas Office Supply',
        contactName: 'Nadia Benali',
        email: 'nadia@atlas.example.com',
        phone: '+00 555 7000',
        country: 'Morocco',
        active: true,
      })
      await expect(page.getByText('Atlas Office Supply added')).toBeVisible()
      await expect(page).toHaveURL(/\/suppliers\/7/)
      await expect(
        page.getByRole('heading', { name: /Atlas Office Supply/, level: 1 }),
      ).toBeVisible()
    })

    test('should not send anything while the form is invalid', async ({ page }) => {
      await mockSuppliers(page, [nordic])
      const calls = await mockApi(page, {
        method: 'POST',
        url: '/api/suppliers',
        response: created,
        status: 201,
      })
      await page.goto('/suppliers')

      await page.getByRole('button', { name: 'New supplier' }).click()
      await page.getByLabel('Email').fill('nadia@')
      await page.getByRole('button', { name: 'Add supplier' }).click()

      await expect(page.getByText('Enter a name')).toBeVisible()
      await expect(page.getByText('Enter a contact name')).toBeVisible()
      await expect(page.getByText('Enter a valid email')).toBeVisible()
      expect(calls).toHaveLength(0)
    })
  })
})
