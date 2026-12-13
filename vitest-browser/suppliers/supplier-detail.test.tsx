import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import { mockApi } from '../support/api'
import { renderApp } from '../support/render'
import { signInAs, users } from '../support/session'
import {
  lisbon,
  mockSupplier,
  mockSupplierProducts,
  nordic,
  nordicProducts,
} from './suppliers.mocks'

const openSupplier = (supplier = nordic, products = nordicProducts) => {
  mockSupplier(supplier)
  mockSupplierProducts(supplier.id, products)
  return renderApp(`/suppliers/${supplier.id}`)
}

const findSupplierHeading = (name: RegExp) => screen.findByRole('heading', { name, level: 1 })

describe('Suppliers', () => {
  beforeEach(async () => {
    await signInAs(users.admin)
  })

  describe('Detail', () => {
    it('should show the contact details and the products it supplies', async () => {
      openSupplier()

      expect(await findSupplierHeading(/Nordic Furniture AB/)).toHaveTextContent('Active')
      expect(screen.getByText('Astrid Lindqvist')).toBeVisible()
      expect(screen.getByText('astrid@nordic.example.com')).toBeVisible()
      expect(screen.getByText('+00 555 1000')).toBeVisible()

      await waitFor(() =>
        expect(screen.getByRole('table', { name: 'Supplied products' })).toBeVisible(),
      )
      const chair = await screen.findByRole('row', { name: /Ergonomic chair/ })
      expect(chair).toHaveTextContent('SKU-101')
      expect(chair).toHaveTextContent('€329.00')
      expect(screen.getByRole('link', { name: 'Standing desk' })).toHaveAttribute(
        'href',
        '/products/1',
      )
    })

    it('should say when the supplier has no products', async () => {
      openSupplier(lisbon, [])

      await waitFor(() =>
        expect(screen.getByText('This supplier has no products yet')).toBeVisible(),
      )
    })

    it('should say the supplier does not exist when the server answers 404', async () => {
      mockSupplier(nordic, 404)
      mockSupplierProducts(nordic.id, [])
      renderApp('/suppliers/1')

      await waitFor(() =>
        expect(screen.getByRole('heading', { name: 'Supplier not found' })).toBeVisible(),
      )
      expect(screen.getByRole('link', { name: 'Back to suppliers' })).toBeVisible()
    })
  })

  describe('Changing a supplier', () => {
    it('should edit the contact details in a dialog', async () => {
      const { user } = openSupplier()
      const saved = { ...nordic, contactName: 'Erik Nilsson' }
      const requests = mockApi({ method: 'PATCH', url: '/api/suppliers/1', response: saved })

      await user.click(await screen.findByRole('button', { name: 'Edit' }))
      const dialog = await screen.findByRole('dialog', { name: 'Edit Nordic Furniture AB' })
      await waitFor(() => expect(dialog).toBeVisible())
      const contact = within(dialog).getByLabelText('Contact name')
      expect(contact).toHaveValue('Astrid Lindqvist')
      await user.clear(contact)
      await user.type(contact, 'Erik Nilsson')
      await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

      await waitFor(() => expect(screen.getByText('Nordic Furniture AB saved')).toBeVisible())
      expect(requests).toHaveLength(1)
      expect(requests[0].body).toEqual({
        name: 'Nordic Furniture AB',
        contactName: 'Erik Nilsson',
        email: 'astrid@nordic.example.com',
        phone: '+00 555 1000',
        country: 'Sweden',
      })
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      expect(screen.getByText('Erik Nilsson')).toBeVisible()
    })

    it('should deactivate a supplier only after the user confirms', async () => {
      const { user } = openSupplier()
      const requests = mockApi({
        method: 'PATCH',
        url: '/api/suppliers/1',
        response: { ...nordic, active: false },
      })

      await user.click(await screen.findByRole('button', { name: 'Deactivate' }))
      await waitFor(() =>
        expect(
          screen.getByRole('alertdialog', { name: 'Deactivate Nordic Furniture AB?' }),
        ).toBeVisible(),
      )
      await user.click(screen.getByRole('button', { name: 'Keep it' }))
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
      expect(requests).toHaveLength(0)

      await user.click(await screen.findByRole('button', { name: 'Deactivate' }))
      const confirm = await screen.findByRole('alertdialog', {
        name: 'Deactivate Nordic Furniture AB?',
      })
      await user.click(within(confirm).getByRole('button', { name: 'Deactivate' }))

      await waitFor(() => expect(screen.getByText('Nordic Furniture AB deactivated')).toBeVisible())
      expect(requests).toHaveLength(1)
      expect(requests[0].body).toEqual({ active: false })
      expect(await findSupplierHeading(/Nordic Furniture AB/)).toHaveTextContent('Inactive')
      await waitFor(() => expect(screen.getByRole('button', { name: 'Reactivate' })).toBeVisible())
    })

    it('should reactivate an inactive supplier', async () => {
      const { user } = openSupplier(lisbon, [])
      const requests = mockApi({
        method: 'PATCH',
        url: '/api/suppliers/5',
        response: { ...lisbon, active: true },
      })

      await user.click(await screen.findByRole('button', { name: 'Reactivate' }))

      await waitFor(() => expect(screen.getByText('Lisbon Paper Works reactivated')).toBeVisible())
      expect(requests).toHaveLength(1)
      expect(requests[0].body).toEqual({ active: true })
      await waitFor(() => expect(screen.getByRole('button', { name: 'Deactivate' })).toBeVisible())
    })

    it('should keep the supplier active and tell the user when deactivating fails', async () => {
      const { user } = openSupplier()
      const requests = mockApi({
        method: 'PATCH',
        url: '/api/suppliers/1',
        response: { message: 'boom' },
        status: 500,
      })

      await user.click(await screen.findByRole('button', { name: 'Deactivate' }))
      const confirm = await screen.findByRole('alertdialog')
      await user.click(within(confirm).getByRole('button', { name: 'Deactivate' }))

      await waitFor(() =>
        expect(screen.getByText('Could not update Nordic Furniture AB')).toBeVisible(),
      )
      expect(requests).toHaveLength(1)
      expect(await findSupplierHeading(/Nordic Furniture AB/)).toHaveTextContent('Active')
    })
  })
})
