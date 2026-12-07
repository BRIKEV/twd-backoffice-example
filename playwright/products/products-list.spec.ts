import { expect, test } from '../support/test'

import { signInAs, users } from '../support/session'
import { chair, desk, LIST_URL, mockProducts, webcam } from './products.mocks'

test.describe('Products', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, users.admin)
  })

  test.describe('List', () => {
    test('should show each product with its category, price, stock level and status', async ({
      page,
    }) => {
      await mockProducts(page, [chair, desk, webcam], { url: LIST_URL })
      await page.goto('/products')

      const deskRow = page.getByRole('row', { name: /Standing desk/ })
      await expect(deskRow).toContainText('SKU-100')
      await expect(deskRow).toContainText('Furniture')
      await expect(deskRow).toContainText('€489.00')
      await expect(deskRow).toContainText('42')
      await expect(deskRow).toContainText('In stock')
      await expect(deskRow).toContainText('Active')
      await expect(page.getByRole('row', { name: /Ergonomic chair/ })).toContainText('Low stock')
      const webcamRow = page.getByRole('row', { name: /Webcam 4K/ })
      await expect(webcamRow).toContainText('Out of stock')
      await expect(webcamRow).toContainText('Archived')
      await expect(page.getByText('Showing 1–3 of 3 products')).toBeVisible()
    })

    test('should search on the server and keep the term in the URL', async ({ page }) => {
      await mockProducts(page, [chair, desk])
      await page.goto('/products')
      await expect(page.getByRole('row', { name: /Ergonomic chair/ })).toBeVisible()

      await mockProducts(page, [desk], { url: `${LIST_URL}&q=desk` })
      await page.getByLabel('Search products').fill('desk')
      await page.getByRole('button', { name: 'Search' }).click()

      await expect(page.getByRole('row', { name: /Ergonomic chair/ })).toHaveCount(0)
      await expect(page.getByRole('row', { name: /Standing desk/ })).toBeVisible()
      await expect(page).toHaveURL(/\/products\?search=desk/)
    })

    test('should filter by category', async ({ page }) => {
      await mockProducts(page, [chair, webcam])
      await page.goto('/products')
      await expect(page.getByRole('row', { name: /Ergonomic chair/ })).toBeVisible()

      await mockProducts(page, [webcam], { url: `${LIST_URL}&category=electronics` })
      await page.getByRole('combobox', { name: 'Filter by category' }).click()
      await page.getByRole('option', { name: 'Electronics' }).click()

      await expect(page.getByRole('row', { name: /Ergonomic chair/ })).toHaveCount(0)
      await expect(page.getByRole('row', { name: /Webcam 4K/ })).toBeVisible()
      await expect(page).toHaveURL(/\/products\?category=electronics/)
    })

    test('should ask for products with fewer than ten units when showing low stock only', async ({
      page,
    }) => {
      await mockProducts(page, [chair, desk])
      await page.goto('/products')
      await expect(page.getByRole('row', { name: /Standing desk/ })).toBeVisible()

      await mockProducts(page, [chair], { url: `${LIST_URL}&stock_lte=9` })
      await page.getByRole('checkbox', { name: 'Low stock only' }).click()

      await expect(page.getByRole('row', { name: /Standing desk/ })).toHaveCount(0)
      await expect(page.getByRole('row', { name: /Ergonomic chair/ })).toBeVisible()
      await expect(page).toHaveURL(/\/products\?lowStock=true/)
    })

    test('should read the filters from the URL when the page is opened', async ({ page }) => {
      await mockProducts(page, [chair], { url: `${LIST_URL}&category=furniture&stock_lte=9` })
      await page.goto('/products?category=furniture&lowStock=true')

      await expect(page.getByRole('row', { name: /Ergonomic chair/ })).toBeVisible()
      await expect(page.getByRole('combobox', { name: 'Filter by category' })).toContainText(
        'Furniture',
      )
      await expect(page.getByRole('checkbox', { name: 'Low stock only' })).toHaveAttribute(
        'aria-checked',
        'true',
      )
    })

    test('should offer to clear the filters when nothing matches them', async ({ page }) => {
      await mockProducts(page, [])
      await page.goto('/products?lowStock=true')

      await expect(page.getByText('No products match your filters')).toBeVisible()

      await mockProducts(page, [desk], { url: LIST_URL })
      await page.getByRole('button', { name: 'Clear filters' }).click()

      await expect(page.getByRole('row', { name: /Standing desk/ })).toBeVisible()
    })

    test('should say there are no products yet when the catalog is empty', async ({ page }) => {
      await mockProducts(page, [])
      await page.goto('/products')

      await expect(page.getByText('No products yet')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Clear filters' })).toHaveCount(0)
    })

    test('should show an error when the list fails and load it again on retry', async ({
      page,
    }) => {
      await mockProducts(page, [], { status: 500 })
      await page.goto('/products')

      await expect(page.getByRole('alert')).toContainText('Could not load products')

      await mockProducts(page, [desk])
      await page.getByRole('button', { name: 'Retry' }).click()

      await expect(page.getByRole('row', { name: /Standing desk/ })).toBeVisible()
      await expect(page.getByRole('alert')).toHaveCount(0)
    })
  })
})
