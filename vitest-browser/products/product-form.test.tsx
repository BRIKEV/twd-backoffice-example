import { screen, waitFor } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vite-plus/test'
import { userEvent as realUser } from 'vite-plus/test/browser/context'

import { mockApi } from '../support/api'
import { currentUrl, renderApp } from '../support/render'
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

const fill = async (user: UserEvent, label: string, value: string) => {
  const input = await screen.findByLabelText(label)
  await user.clear(input)
  await user.type(input, value)
}

const choose = async (label: string, option: string) => {
  await realUser.click(await screen.findByRole('combobox', { name: label }))
  await realUser.click(await screen.findByRole('option', { name: option }))
}

describe('Products', () => {
  beforeEach(async () => {
    await signInAs(users.admin)
  })

  describe('Creating a product', () => {
    it('should create the product and open it', async () => {
      mockSuppliers()
      const requests = mockApi({
        method: 'POST',
        url: '/api/products',
        response: created,
        status: 201,
      })
      mockProduct(created)
      const { router, user } = renderApp('/products/new')

      await fill(user, 'SKU', 'SKU-200')
      await fill(user, 'Name', 'Desk lamp')
      await choose('Category', 'Office')
      await choose('Supplier', 'Shenzhen Electronics Co')
      await fill(user, 'Price', '59.90')
      await fill(user, 'Stock', '25')
      expect(screen.getByRole('switch', { name: 'Active' })).toHaveAttribute('aria-checked', 'true')
      await user.click(screen.getByRole('button', { name: 'Create product' }))

      await waitFor(() => expect(screen.getByText('Desk lamp created')).toBeVisible())
      expect(requests).toHaveLength(1)
      expect(requests[0].body).toEqual({
        sku: 'SKU-200',
        name: 'Desk lamp',
        category: 'office',
        price: 59.9,
        stock: 25,
        supplierId: 2,
        active: true,
      })
      await waitFor(() =>
        expect(screen.getByRole('heading', { name: /Desk lamp/, level: 1 })).toBeVisible(),
      )
      expect(currentUrl(router)).toBe('/products/16')
    })

    it('should not send anything while the form is invalid', async () => {
      mockSuppliers()
      const requests = mockApi({
        method: 'POST',
        url: '/api/products',
        response: created,
        status: 201,
      })
      const { user } = renderApp('/products/new')

      await fill(user, 'SKU', 'lamp-1')
      await fill(user, 'Price', '-1')
      await fill(user, 'Stock', '2.5')
      await user.click(screen.getByRole('button', { name: 'Create product' }))

      await waitFor(() => expect(screen.getByText('Use the format SKU-123')).toBeVisible())
      await waitFor(() => expect(screen.getByText('Enter a name')).toBeVisible())
      await waitFor(() => expect(screen.getByText('Choose a category')).toBeVisible())
      await waitFor(() => expect(screen.getByText('Choose a supplier')).toBeVisible())
      await waitFor(() => expect(screen.getByText('Cannot be negative')).toBeVisible())
      await waitFor(() => expect(screen.getByText('Use a whole number')).toBeVisible())
      expect(requests).toHaveLength(0)
    })

    it('should ask for a SKU when it is left empty', async () => {
      mockSuppliers()
      const { user } = renderApp('/products/new')

      await user.click(await screen.findByRole('button', { name: 'Create product' }))

      await waitFor(() => expect(screen.getByText('Enter a SKU')).toBeVisible())
      await waitFor(() => expect(screen.getByText('Enter a price')).toBeVisible())
      await waitFor(() => expect(screen.getByText('Enter the stock')).toBeVisible())
    })
  })

  describe('Editing a product', () => {
    it('should load the product, archive it and save the new stock', async () => {
      mockSuppliers()
      mockProduct(chair)
      const saved = { ...chair, stock: 0, active: false }
      const requests = mockApi({ method: 'PATCH', url: '/api/products/2', response: saved })
      const { user } = renderApp('/products/2')

      expect(
        await screen.findByRole('heading', { name: /Ergonomic chair/, level: 1 }),
      ).toHaveTextContent('Low stock')
      expect(screen.getByLabelText('SKU')).toHaveValue('SKU-101')
      expect(screen.getByRole('combobox', { name: 'Category' })).toHaveTextContent('Furniture')
      // The select shows the saved value once its options have loaded.
      await waitFor(() =>
        expect(screen.getByRole('combobox', { name: 'Supplier' })).toHaveTextContent(
          'Nordic Furniture AB',
        ),
      )

      await fill(user, 'Stock', '0')
      await user.click(screen.getByRole('switch', { name: 'Active' }))
      await user.click(screen.getByRole('button', { name: 'Save changes' }))

      await waitFor(() => expect(screen.getByText('Ergonomic chair saved')).toBeVisible())
      expect(requests).toHaveLength(1)
      expect(requests[0].body).toEqual({
        sku: 'SKU-101',
        name: 'Ergonomic chair',
        category: 'furniture',
        price: 329,
        stock: 0,
        supplierId: 1,
        active: false,
      })
      expect(
        await screen.findByRole('heading', { name: /Ergonomic chair/, level: 1 }),
      ).toHaveTextContent('Out of stock')
    })

    it('should keep the changes and tell the user when saving fails', async () => {
      mockSuppliers()
      mockProduct(chair)
      mockApi({
        method: 'PATCH',
        url: '/api/products/2',
        response: { message: 'boom' },
        status: 500,
      })
      const { user } = renderApp('/products/2')
      expect(await screen.findByLabelText('SKU')).toHaveValue('SKU-101')

      await fill(user, 'Price', '299')
      await user.click(screen.getByRole('button', { name: 'Save changes' }))

      await waitFor(() => expect(screen.getByText('Could not save Ergonomic chair')).toBeVisible())
      expect(screen.getByLabelText('Price')).toHaveValue(299)
    })

    it('should say the product does not exist when the server answers 404', async () => {
      mockSuppliers()
      mockProduct(chair, 404)
      renderApp('/products/2')

      await waitFor(() =>
        expect(screen.getByRole('heading', { name: 'Product not found' })).toBeVisible(),
      )
      expect(screen.getByRole('link', { name: 'Back to products' })).toBeVisible()
    })
  })
})
