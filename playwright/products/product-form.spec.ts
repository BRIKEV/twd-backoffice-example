import { type Page } from '@playwright/test'

import { expect, test } from '../support/test'

import { mockApi } from '../support/api'
import { signInAs, users } from '../support/session'
import { chair, mockProduct, mockSuppliers } from './products.mocks'

const created = {
  id: 16,
  sku: 'SKU-200',
  name: 'Desk lamp',
  category: 'office' as const,
  price: 59.9,
  stock: 25,
  supplierId: 2,
  active: true,
}

const choose = async (page: Page, label: string, option: string) => {
  await page.getByRole('combobox', { name: label }).click()
  await page.getByRole('option', { name: option, exact: true }).click()
}

test.describe('Products', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, users.admin)
  })

  test.describe('Creating a product', () => {
    test('should create the product and open it', async ({ page }) => {
      await mockSuppliers(page)
      const calls = await mockApi(page, {
        method: 'POST',
        url: '/api/products',
        response: created,
        status: 201,
      })
      await mockProduct(page, created)
      await page.goto('/products/new')

      await page.getByLabel('SKU').fill('SKU-200')
      await page.getByLabel('Name').fill('Desk lamp')
      await choose(page, 'Category', 'Office')
      await choose(page, 'Supplier', 'Shenzhen Electronics Co')
      await page.getByLabel('Price').fill('59.90')
      await page.getByLabel('Stock').fill('25')
      await expect(page.getByRole('switch', { name: 'Active' })).toHaveAttribute(
        'aria-checked',
        'true',
      )
      await page.getByRole('button', { name: 'Create product' }).click()

      await expect.poll(() => calls.length).toBe(1)
      expect(calls[0].postDataJSON()).toEqual({
        sku: 'SKU-200',
        name: 'Desk lamp',
        category: 'office',
        price: 59.9,
        stock: 25,
        supplierId: 2,
        active: true,
      })
      await expect(page.getByText('Desk lamp created')).toBeVisible()
      await expect(page).toHaveURL(/\/products\/16/)
      await expect(page.getByRole('heading', { name: /Desk lamp/, level: 1 })).toBeVisible()
    })

    test('should not send anything while the form is invalid', async ({ page }) => {
      const suppliers = await mockSuppliers(page)
      const calls = await mockApi(page, {
        method: 'POST',
        url: '/api/products',
        response: created,
        status: 201,
      })
      await page.goto('/products/new')
      await expect.poll(() => suppliers.length).toBeGreaterThan(0)

      await page.getByLabel('SKU').fill('lamp-1')
      await page.getByLabel('Price').fill('-1')
      await page.getByLabel('Stock').fill('2.5')
      await page.getByRole('button', { name: 'Create product' }).click()

      await expect(page.getByText('Use the format SKU-123')).toBeVisible()
      await expect(page.getByText('Enter a name')).toBeVisible()
      await expect(page.getByText('Choose a category')).toBeVisible()
      await expect(page.getByText('Choose a supplier')).toBeVisible()
      await expect(page.getByText('Cannot be negative')).toBeVisible()
      await expect(page.getByText('Use a whole number')).toBeVisible()
      expect(calls).toHaveLength(0)
    })

    test('should ask for a SKU when it is left empty', async ({ page }) => {
      const suppliers = await mockSuppliers(page)
      await page.goto('/products/new')
      await expect.poll(() => suppliers.length).toBeGreaterThan(0)

      await page.getByRole('button', { name: 'Create product' }).click()

      await expect(page.getByText('Enter a SKU')).toBeVisible()
      await expect(page.getByText('Enter a price')).toBeVisible()
      await expect(page.getByText('Enter the stock')).toBeVisible()
    })
  })

  test.describe('Editing a product', () => {
    test('should load the product, archive it and save the new stock', async ({ page }) => {
      await mockSuppliers(page)
      await mockProduct(page, chair)
      const saved = { ...chair, stock: 0, active: false }
      const calls = await mockApi(page, {
        method: 'PATCH',
        url: '/api/products/2',
        response: saved,
      })
      await page.goto('/products/2')

      await expect(page.getByRole('heading', { name: /Ergonomic chair/, level: 1 })).toContainText(
        'Low stock',
      )
      await expect(page.getByLabel('SKU')).toHaveValue('SKU-101')
      await expect(page.getByRole('combobox', { name: 'Category' })).toContainText('Furniture')
      await expect(page.getByRole('combobox', { name: 'Supplier' })).toContainText(
        'Nordic Furniture AB',
      )

      await page.getByLabel('Stock').fill('0')
      await page.getByRole('switch', { name: 'Active' }).click()
      await page.getByRole('button', { name: 'Save changes' }).click()

      await expect.poll(() => calls.length).toBe(1)
      expect(calls[0].postDataJSON()).toEqual({
        sku: 'SKU-101',
        name: 'Ergonomic chair',
        category: 'furniture',
        price: 329,
        stock: 0,
        supplierId: 1,
        active: false,
      })
      await expect(page.getByText('Ergonomic chair saved')).toBeVisible()
      await expect(page.getByRole('heading', { name: /Ergonomic chair/, level: 1 })).toContainText(
        'Out of stock',
      )
    })

    test('should keep the changes and tell the user when saving fails', async ({ page }) => {
      await mockSuppliers(page)
      await mockProduct(page, chair)
      const calls = await mockApi(page, {
        method: 'PATCH',
        url: '/api/products/2',
        response: { message: 'boom' },
        status: 500,
      })
      await page.goto('/products/2')
      await expect(page.getByLabel('SKU')).toHaveValue('SKU-101')

      await page.getByLabel('Price').fill('299')
      await page.getByRole('button', { name: 'Save changes' }).click()
      await expect.poll(() => calls.length).toBe(1)

      await expect(page.getByText('Could not save Ergonomic chair')).toBeVisible()
      await expect(page.getByLabel('Price')).toHaveValue('299')
    })

    test('should say the product does not exist when the server answers 404', async ({ page }) => {
      await mockSuppliers(page)
      await mockProduct(page, chair, 404)
      await page.goto('/products/2')

      await expect(page.getByRole('heading', { name: 'Product not found' })).toBeVisible()
      await expect(page.getByRole('link', { name: 'Back to products' })).toBeVisible()
    })
  })
})
