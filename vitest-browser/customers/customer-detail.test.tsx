import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import { mockApi } from '../support/api'
import { renderApp } from '../support/render'
import { signInAs, users } from '../support/session'
import { ada, adaOrders, alan, mockCustomer, mockCustomerOrders } from './customers.mocks'

const openCustomer = (customer = ada, orders = adaOrders) => {
  mockCustomer(customer)
  mockCustomerOrders(customer.id, orders)
  return renderApp(`/customers/${customer.id}`)
}

const customerHeading = (name: RegExp) => screen.findByRole('heading', { name, level: 1 })

describe('Customers', () => {
  beforeEach(async () => {
    await signInAs(users.admin)
  })

  describe('Detail', () => {
    it('should show the contact details in the overview', async () => {
      openCustomer()

      expect(await customerHeading(/Ada Lovelace/)).toHaveTextContent('Active')
      expect(screen.getByText('Analytical Engines Ltd · Customer since 05 Jan 2025')).toBeVisible()
      expect(screen.getByRole('tab', { name: 'Overview', selected: true })).toBeVisible()
      expect(screen.getByText('ada.lovelace@example.com')).toBeVisible()
      expect(screen.getByText('+34 600 100 200')).toBeVisible()
      expect(screen.getByText('Madrid, Spain')).toBeVisible()
    })

    it('should list the orders of the customer, newest first, in the orders tab', async () => {
      const { user } = openCustomer()

      await user.click(await screen.findByRole('tab', { name: 'Orders' }))

      await waitFor(() =>
        expect(screen.getByRole('table', { name: 'Customer orders' })).toBeVisible(),
      )
      const paid = await screen.findByRole('row', { name: /ORD-1003/ })
      expect(paid).toHaveTextContent('Paid')
      expect(paid).toHaveTextContent('€489.00')
      expect(paid).toHaveTextContent('02 Jan 2026')
      expect(screen.getByRole('row', { name: /ORD-1007/ })).toHaveTextContent('€99.00')
      expect(screen.getByRole('link', { name: 'ORD-1003' })).toHaveAttribute('href', '/orders/1003')
    })

    it('should say when the customer has no orders', async () => {
      const { user } = openCustomer(alan, [])

      await user.click(await screen.findByRole('tab', { name: 'Orders' }))

      await waitFor(() => expect(screen.getByText('This customer has no orders yet')).toBeVisible())
    })

    it('should say the customer does not exist when the server answers 404', async () => {
      mockCustomer(ada, 404)
      renderApp('/customers/1')

      await waitFor(() =>
        expect(screen.getByRole('heading', { name: 'Customer not found' })).toBeVisible(),
      )
      expect(screen.getByRole('link', { name: 'Back to customers' })).toBeVisible()
    })

    it('should show an error for any other failure', async () => {
      mockCustomer(ada, 500)
      renderApp('/customers/1')

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the customer')
    })
  })

  describe('Changing a customer', () => {
    it('should edit the contact details in a dialog', async () => {
      const { user } = openCustomer()
      const saved = { ...ada, city: 'Seville' }
      const calls = mockApi({ method: 'PATCH', url: '/api/customers/1', response: saved })

      await user.click(await screen.findByRole('button', { name: 'Edit' }))
      const dialog = await screen.findByRole('dialog', { name: 'Edit Ada Lovelace' })
      await waitFor(() => expect(dialog).toBeVisible())
      expect(within(dialog).getByLabelText('Email')).toHaveValue(ada.email)
      const city = within(dialog).getByLabelText('City')
      await user.clear(city)
      await user.type(city, 'Seville')
      await user.click(within(dialog).getByRole('button', { name: 'Save changes' }))

      await waitFor(() => expect(screen.getByText('Ada Lovelace saved')).toBeVisible())
      expect(calls).toHaveLength(1)
      expect(calls[0].body).toEqual({
        name: 'Ada Lovelace',
        email: 'ada.lovelace@example.com',
        company: 'Analytical Engines Ltd',
        phone: '+34 600 100 200',
        city: 'Seville',
        country: 'Spain',
      })
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      expect(screen.getByText('Seville, Spain')).toBeVisible()
    })

    it('should deactivate an active customer', async () => {
      const { user } = openCustomer()
      const calls = mockApi({
        method: 'PATCH',
        url: '/api/customers/1',
        response: { ...ada, status: 'inactive' },
      })

      await user.click(await screen.findByRole('button', { name: 'Deactivate' }))

      await waitFor(() => expect(screen.getByText('Ada Lovelace deactivated')).toBeVisible())
      expect(calls).toHaveLength(1)
      expect(calls[0].body).toEqual({ status: 'inactive' })
      expect(await customerHeading(/Ada Lovelace/)).toHaveTextContent('Inactive')
      expect(screen.getByRole('button', { name: 'Activate' })).toBeVisible()
    })

    it('should activate an inactive customer', async () => {
      const { user } = openCustomer(alan)
      const calls = mockApi({
        method: 'PATCH',
        url: '/api/customers/3',
        response: { ...alan, status: 'active' },
      })

      await user.click(await screen.findByRole('button', { name: 'Activate' }))

      await waitFor(() => expect(screen.getByRole('button', { name: 'Deactivate' })).toBeVisible())
      expect(calls).toHaveLength(1)
      expect(calls[0].body).toEqual({ status: 'active' })
    })

    it('should keep the status and tell the user when the change fails', async () => {
      const { user } = openCustomer()
      const calls = mockApi({
        method: 'PATCH',
        url: '/api/customers/1',
        response: { message: 'boom' },
        status: 500,
      })

      await user.click(await screen.findByRole('button', { name: 'Deactivate' }))

      await waitFor(() => expect(screen.getByText('Could not update Ada Lovelace')).toBeVisible())
      expect(calls).toHaveLength(1)
      expect(screen.getByRole('button', { name: 'Deactivate' })).toBeVisible()
    })
  })
})
