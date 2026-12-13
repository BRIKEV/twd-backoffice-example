import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import { mockApi } from '../support/api'
import { currentUrl, renderApp } from '../support/render'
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

const fill = async (user: UserEvent, label: string, value: string) => {
  const input = within(screen.getByRole('dialog')).getByLabelText(label)
  await user.clear(input)
  await user.type(input, value)
}

describe('Customers', () => {
  beforeEach(async () => {
    await signInAs(users.admin)
  })

  describe('List', () => {
    it('should show the customers by name, ten at a time, with their company, email, city and status', async () => {
      mockCustomers([ada, alan], { url: LIST_URL })
      renderApp('/customers')

      const adaRow = await screen.findByRole('row', { name: /Ada Lovelace/ })
      expect(adaRow).toHaveTextContent('Analytical Engines Ltd')
      expect(adaRow).toHaveTextContent('ada.lovelace@example.com')
      expect(adaRow).toHaveTextContent('Madrid')
      expect(adaRow).toHaveTextContent('Active')
      expect(screen.getByRole('row', { name: /Alan Turing/ })).toHaveTextContent('Inactive')
      expect(screen.getByText('Showing 1–2 of 2 customers')).toBeVisible()
    })

    it('should search on the server and keep the term in the URL', async () => {
      mockCustomers([ada, alan])
      const { router, user } = renderApp('/customers')
      await waitFor(() => expect(screen.getByRole('row', { name: /Ada Lovelace/ })).toBeVisible())

      mockCustomers([alan], { url: `${LIST_URL}&q=turing` })
      await user.type(screen.getByLabelText('Search customers'), 'turing')
      await user.click(screen.getByRole('button', { name: 'Search' }))

      await waitFor(() => expect(screen.queryByRole('row', { name: /Ada Lovelace/ })).toBeNull())
      expect(screen.getByRole('row', { name: /Alan Turing/ })).toBeVisible()
      expect(currentUrl(router)).toBe('/customers?search=turing')
    })

    it('should filter by status and keep it in the URL', async () => {
      mockCustomers([ada, alan])
      const { router, user } = renderApp('/customers')
      await waitFor(() => expect(screen.getByRole('row', { name: /Ada Lovelace/ })).toBeVisible())

      mockCustomers([alan], { url: `${LIST_URL}&status=inactive` })
      await user.click(screen.getByRole('combobox', { name: 'Filter by status' }))
      await user.click(await screen.findByRole('option', { name: 'Inactive' }))

      await waitFor(() => expect(screen.queryByRole('row', { name: /Ada Lovelace/ })).toBeNull())
      expect(screen.getByRole('row', { name: /Alan Turing/ })).toBeVisible()
      expect(currentUrl(router)).toBe('/customers?status=inactive')
    })

    it('should read the filters from the URL when the page is opened', async () => {
      mockCustomers([ada], { url: `${LIST_URL}&q=ada&status=active` })
      renderApp('/customers?search=ada&status=active')

      await waitFor(() => expect(screen.getByRole('row', { name: /Ada Lovelace/ })).toBeVisible())
      expect(screen.getByLabelText('Search customers')).toHaveValue('ada')
      expect(screen.getByRole('combobox', { name: 'Filter by status' })).toHaveTextContent('Active')
    })

    it('should offer to clear the filters when nothing matches them', async () => {
      mockCustomers([])
      const { router, user } = renderApp('/customers?search=nobody')

      await waitFor(() => expect(screen.getByText('No customers match your filters')).toBeVisible())

      mockCustomers([ada], { url: LIST_URL })
      await user.click(screen.getByRole('button', { name: 'Clear filters' }))

      await waitFor(() => expect(screen.getByRole('row', { name: /Ada Lovelace/ })).toBeVisible())
      expect(currentUrl(router)).toBe('/customers')
    })

    it('should say there are no customers yet when the list is empty', async () => {
      mockCustomers([])
      renderApp('/customers')

      await waitFor(() => expect(screen.getByText('No customers yet')).toBeVisible())
      expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull()
    })

    it('should show an error when the list fails and load it again on retry', async () => {
      mockCustomers([], { status: 500 })
      const { user } = renderApp('/customers')

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not load customers')

      mockCustomers([ada])
      await user.click(screen.getByRole('button', { name: 'Retry' }))

      await waitFor(() => expect(screen.getByRole('row', { name: /Ada Lovelace/ })).toBeVisible())
      expect(screen.queryByRole('alert')).toBeNull()
    })
  })

  describe('Creating a customer', () => {
    it('should add an active customer and open it', async () => {
      mockCustomers([ada])
      const calls = mockApi({
        method: 'POST',
        url: '/api/customers',
        response: created,
        status: 201,
      })
      mockCustomer(created)
      const { router, user } = renderApp('/customers')
      await waitFor(() => expect(screen.getByRole('row', { name: /Ada Lovelace/ })).toBeVisible())

      await user.click(screen.getByRole('button', { name: 'New customer' }))
      await waitFor(() =>
        expect(screen.getByRole('dialog', { name: 'New customer' })).toBeVisible(),
      )
      await fill(user, 'Name', 'Hedy Lamarr')
      await fill(user, 'Email', 'hedy@example.com')
      await fill(user, 'Company', 'Frequency Hopping Inc')
      await fill(user, 'Phone', '+1 555 0100')
      await fill(user, 'City', 'Vienna')
      await fill(user, 'Country', 'Austria')
      await user.click(screen.getByRole('button', { name: 'Add customer' }))

      await waitFor(() =>
        expect(screen.getByRole('heading', { name: /Hedy Lamarr/, level: 1 })).toBeVisible(),
      )
      expect(calls).toHaveLength(1)
      expect(calls[0].body).toMatchObject({
        name: 'Hedy Lamarr',
        email: 'hedy@example.com',
        company: 'Frequency Hopping Inc',
        phone: '+1 555 0100',
        city: 'Vienna',
        country: 'Austria',
        status: 'active',
        createdAt: expect.any(String),
      })
      await waitFor(() => expect(screen.getByText('Hedy Lamarr added')).toBeVisible())
      expect(currentUrl(router)).toBe('/customers/11')
    })

    it('should not send anything while the form is invalid', async () => {
      mockCustomers([ada])
      const calls = mockApi({
        method: 'POST',
        url: '/api/customers',
        response: created,
        status: 201,
      })
      const { user } = renderApp('/customers')
      await waitFor(() => expect(screen.getByRole('row', { name: /Ada Lovelace/ })).toBeVisible())

      await user.click(screen.getByRole('button', { name: 'New customer' }))
      await screen.findByRole('dialog', { name: 'New customer' })
      await fill(user, 'Email', 'not-an-email')
      await user.click(screen.getByRole('button', { name: 'Add customer' }))

      await waitFor(() => expect(screen.getByText('Enter a name')).toBeVisible())
      expect(screen.getByText('Enter a valid email')).toBeVisible()
      expect(screen.getByText('Enter a country')).toBeVisible()
      expect(screen.getByRole('dialog', { name: 'New customer' })).toBeVisible()
      expect(calls).toHaveLength(0)
    })
  })
})
