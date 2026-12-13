import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import { mockApi } from '../support/api'
import { currentUrl, renderApp } from '../support/render'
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

const fill = async (user: UserEvent, dialog: HTMLElement, label: string, value: string) => {
  const input = within(dialog).getByLabelText(label)
  await user.clear(input)
  await user.type(input, value)
}

describe('Suppliers', () => {
  beforeEach(async () => {
    await signInAs(users.admin)
  })

  describe('List', () => {
    it('should show the suppliers by name with their contact, email, country and status', async () => {
      mockSuppliers([lisbon, nordic], { url: LIST_URL })
      renderApp('/suppliers')

      const nordicRow = await screen.findByRole('row', { name: /Nordic Furniture AB/ })
      expect(nordicRow).toHaveTextContent('Astrid Lindqvist')
      expect(nordicRow).toHaveTextContent('astrid@nordic.example.com')
      expect(nordicRow).toHaveTextContent('Sweden')
      expect(nordicRow).toHaveTextContent('Active')
      expect(screen.getByRole('row', { name: /Lisbon Paper Works/ })).toHaveTextContent('Inactive')
      await waitFor(() => expect(screen.getByText('Showing 1–2 of 2 suppliers')).toBeVisible())
    })

    it('should search on the server and keep the term in the URL', async () => {
      mockSuppliers([lisbon, nordic])
      const { router, user } = renderApp('/suppliers')
      await waitFor(() =>
        expect(screen.getByRole('row', { name: /Lisbon Paper Works/ })).toBeVisible(),
      )

      mockSuppliers([nordic], { url: `${LIST_URL}&q=nordic` })
      await user.type(screen.getByLabelText('Search suppliers'), 'nordic')
      await user.click(screen.getByRole('button', { name: 'Search' }))

      await waitFor(() =>
        expect(screen.queryByRole('row', { name: /Lisbon Paper Works/ })).toBeNull(),
      )
      expect(screen.getByRole('row', { name: /Nordic Furniture AB/ })).toBeVisible()
      expect(currentUrl(router)).toBe('/suppliers?search=nordic')
    })

    it('should ask for inactive suppliers only when filtering by inactive', async () => {
      mockSuppliers([lisbon, nordic])
      const { router, user } = renderApp('/suppliers')
      await waitFor(() =>
        expect(screen.getByRole('row', { name: /Nordic Furniture AB/ })).toBeVisible(),
      )

      mockSuppliers([lisbon], { url: `${LIST_URL}&active=false` })
      await user.click(screen.getByRole('combobox', { name: 'Filter by status' }))
      await user.click(await screen.findByRole('option', { name: 'Inactive' }))

      await waitFor(() =>
        expect(screen.queryByRole('row', { name: /Nordic Furniture AB/ })).toBeNull(),
      )
      expect(screen.getByRole('row', { name: /Lisbon Paper Works/ })).toBeVisible()
      expect(currentUrl(router)).toBe('/suppliers?status=inactive')
    })

    it('should read the active filter from the URL when the page is opened', async () => {
      mockSuppliers([nordic], { url: `${LIST_URL}&active=true` })
      renderApp('/suppliers?status=active')

      await waitFor(() =>
        expect(screen.getByRole('row', { name: /Nordic Furniture AB/ })).toBeVisible(),
      )
      expect(screen.getByRole('combobox', { name: 'Filter by status' })).toHaveTextContent('Active')
    })

    it('should say there are no suppliers yet when the list is empty', async () => {
      mockSuppliers([])
      renderApp('/suppliers')

      await waitFor(() => expect(screen.getByText('No suppliers yet')).toBeVisible())
    })

    it('should show an error when the list fails and load it again on retry', async () => {
      mockSuppliers([], { status: 500 })
      const { user } = renderApp('/suppliers')

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not load suppliers')

      mockSuppliers([nordic])
      await user.click(screen.getByRole('button', { name: 'Retry' }))

      await waitFor(() =>
        expect(screen.getByRole('row', { name: /Nordic Furniture AB/ })).toBeVisible(),
      )
      expect(screen.queryByRole('alert')).toBeNull()
    })
  })

  describe('Creating a supplier', () => {
    it('should add an active supplier and open it', async () => {
      mockSuppliers([nordic])
      const requests = mockApi({
        method: 'POST',
        url: '/api/suppliers',
        response: created,
        status: 201,
      })
      mockSupplier(created)
      mockSupplierProducts(created.id, [])
      const { router, user } = renderApp('/suppliers')

      await user.click(await screen.findByRole('button', { name: 'New supplier' }))
      const dialog = await screen.findByRole('dialog', { name: 'New supplier' })
      await waitFor(() => expect(dialog).toBeVisible())
      await fill(user, dialog, 'Name', 'Atlas Office Supply')
      await fill(user, dialog, 'Contact name', 'Nadia Benali')
      await fill(user, dialog, 'Email', 'nadia@atlas.example.com')
      await fill(user, dialog, 'Phone', '+00 555 7000')
      await fill(user, dialog, 'Country', 'Morocco')
      await user.click(within(dialog).getByRole('button', { name: 'Add supplier' }))

      await waitFor(() => expect(screen.getByText('Atlas Office Supply added')).toBeVisible())
      expect(requests).toHaveLength(1)
      expect(requests[0].body).toEqual({
        name: 'Atlas Office Supply',
        contactName: 'Nadia Benali',
        email: 'nadia@atlas.example.com',
        phone: '+00 555 7000',
        country: 'Morocco',
        active: true,
      })
      await waitFor(() =>
        expect(
          screen.getByRole('heading', { name: /Atlas Office Supply/, level: 1 }),
        ).toBeVisible(),
      )
      expect(currentUrl(router)).toBe('/suppliers/7')
    })

    it('should not send anything while the form is invalid', async () => {
      mockSuppliers([nordic])
      const requests = mockApi({
        method: 'POST',
        url: '/api/suppliers',
        response: created,
        status: 201,
      })
      const { user } = renderApp('/suppliers')

      await user.click(await screen.findByRole('button', { name: 'New supplier' }))
      const dialog = await screen.findByRole('dialog', { name: 'New supplier' })
      await fill(user, dialog, 'Email', 'nadia@')
      await user.click(within(dialog).getByRole('button', { name: 'Add supplier' }))

      await waitFor(() => expect(within(dialog).getByText('Enter a name')).toBeVisible())
      await waitFor(() => expect(within(dialog).getByText('Enter a contact name')).toBeVisible())
      await waitFor(() => expect(within(dialog).getByText('Enter a valid email')).toBeVisible())
      expect(requests).toHaveLength(0)
    })
  })
})
