import { type Page } from '@playwright/test'

import { expect, test } from '../support/test'

import { mockApi } from '../support/api'
import { signInAs, users } from '../support/session'
import {
  lisbon,
  mockSupplier,
  mockSupplierProducts,
  nordic,
  nordicProducts,
} from './suppliers.mocks'

const openSupplier = async (page: Page, supplier = nordic, products = nordicProducts) => {
  await mockSupplier(page, supplier)
  await mockSupplierProducts(page, supplier.id, products)
  await page.goto(`/suppliers/${supplier.id}`)
  await expect(page.getByRole('heading', { name: supplier.name, level: 1 })).toBeVisible()
}

test.describe('Suppliers', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, users.admin)
  })

  test.describe('Detail', () => {
    test('should show the contact details and the products it supplies', async ({ page }) => {
      await openSupplier(page)

      await expect(
        page.getByRole('heading', { name: /Nordic Furniture AB/, level: 1 }),
      ).toContainText('Active')
      await expect(page.getByText('Astrid Lindqvist')).toBeVisible()
      await expect(page.getByText('astrid@nordic.example.com')).toBeVisible()
      await expect(page.getByText('+00 555 1000')).toBeVisible()

      await expect(page.getByRole('table', { name: 'Supplied products' })).toBeVisible()
      const chair = page.getByRole('row', { name: /Ergonomic chair/ })
      await expect(chair).toContainText('SKU-101')
      await expect(chair).toContainText('€329.00')
      await expect(page.getByRole('link', { name: 'Standing desk' })).toHaveAttribute(
        'href',
        '/products/1',
      )
    })

    test('should say when the supplier has no products', async ({ page }) => {
      await openSupplier(page, lisbon, [])

      await expect(page.getByText('This supplier has no products yet')).toBeVisible()
    })

    test('should say the supplier does not exist when the server answers 404', async ({ page }) => {
      await mockSupplier(page, nordic, 404)
      await mockSupplierProducts(page, nordic.id, [])
      await page.goto('/suppliers/1')

      await expect(page.getByRole('heading', { name: 'Supplier not found' })).toBeVisible()
      await expect(page.getByRole('link', { name: 'Back to suppliers' })).toBeVisible()
    })
  })

  test.describe('Changing a supplier', () => {
    test('should edit the contact details in a dialog', async ({ page }) => {
      await openSupplier(page)
      const saved = { ...nordic, contactName: 'Erik Nilsson' }
      const calls = await mockApi(page, {
        method: 'PATCH',
        url: '/api/suppliers/1',
        response: saved,
      })

      await page.getByRole('button', { name: 'Edit', exact: true }).click()
      const dialog = page.getByRole('dialog', { name: 'Edit Nordic Furniture AB' })
      await expect(dialog).toBeVisible()
      const contact = dialog.getByLabel('Contact name')
      await expect(contact).toHaveValue('Astrid Lindqvist')
      await contact.fill('Erik Nilsson')
      await dialog.getByRole('button', { name: 'Save changes' }).click()

      await expect.poll(() => calls.length).toBe(1)
      expect(calls[0].postDataJSON()).toEqual({
        name: 'Nordic Furniture AB',
        contactName: 'Erik Nilsson',
        email: 'astrid@nordic.example.com',
        phone: '+00 555 1000',
        country: 'Sweden',
      })
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(page.getByText('Nordic Furniture AB saved')).toBeVisible()
      await expect(page.getByText('Erik Nilsson')).toBeVisible()
    })

    test('should deactivate a supplier only after the user confirms', async ({ page }) => {
      await openSupplier(page)
      const calls = await mockApi(page, {
        method: 'PATCH',
        url: '/api/suppliers/1',
        response: { ...nordic, active: false },
      })

      await page.getByRole('button', { name: 'Deactivate' }).click()
      const confirm = page.getByRole('alertdialog', { name: 'Deactivate Nordic Furniture AB?' })
      await expect(confirm).toBeVisible()
      await page.getByRole('button', { name: 'Keep it' }).click()
      await expect(page.getByRole('alertdialog')).toHaveCount(0)
      expect(calls).toHaveLength(0)

      await page.getByRole('button', { name: 'Deactivate' }).click()
      await expect(confirm).toBeVisible()
      // The page behind the dialog is aria-hidden, so the only visible "Deactivate" is the confirm button.
      await page.getByRole('button', { name: 'Deactivate' }).click()

      await expect.poll(() => calls.length).toBe(1)
      expect(calls[0].postDataJSON()).toEqual({ active: false })
      await expect(page.getByText('Nordic Furniture AB deactivated')).toBeVisible()
      await expect(
        page.getByRole('heading', { name: /Nordic Furniture AB/, level: 1 }),
      ).toContainText('Inactive')
      await expect(page.getByRole('button', { name: 'Reactivate' })).toBeVisible()
    })

    test('should reactivate an inactive supplier', async ({ page }) => {
      await openSupplier(page, lisbon, [])
      const calls = await mockApi(page, {
        method: 'PATCH',
        url: '/api/suppliers/5',
        response: { ...lisbon, active: true },
      })

      await page.getByRole('button', { name: 'Reactivate' }).click()

      await expect.poll(() => calls.length).toBe(1)
      expect(calls[0].postDataJSON()).toEqual({ active: true })
      await expect(page.getByText('Lisbon Paper Works reactivated')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Deactivate' })).toBeVisible()
    })

    test('should keep the supplier active and tell the user when deactivating fails', async ({
      page,
    }) => {
      await openSupplier(page)
      const calls = await mockApi(page, {
        method: 'PATCH',
        url: '/api/suppliers/1',
        response: { message: 'boom' },
        status: 500,
      })

      await page.getByRole('button', { name: 'Deactivate' }).click()
      await page.getByRole('alertdialog').getByRole('button', { name: 'Deactivate' }).click()
      await expect.poll(() => calls.length).toBe(1)

      await expect(page.getByText('Could not update Nordic Furniture AB')).toBeVisible()
      await expect(
        page.getByRole('heading', { name: /Nordic Furniture AB/, level: 1 }),
      ).toContainText('Active')
    })
  })
})
