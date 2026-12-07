import { expect, screenDom, screenDomGlobal, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

import { ada, adaOrders, alan, mockCustomer, mockCustomerOrders } from './customers.mocks'

const openCustomer = async (customer = ada, orders = adaOrders) => {
  await mockCustomer(customer)
  await mockCustomerOrders(customer.id, orders)
  await twd.visit(`/customers/${customer.id}`)
  await twd.waitForRequest('getCustomer')
}

describe('Customers', () => {
  beforeEach(async () => {
    twd.clearRequestMockRules()
    await signInAs(users.admin)
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  describe('Detail', () => {
    it('should show the contact details in the overview', async () => {
      await openCustomer()

      const heading = await screenDom.findByRole('heading', { name: /Ada Lovelace/, level: 1 })
      twd.should(heading, 'contain.text', 'Active')
      twd.should(
        await screenDom.findByText('Analytical Engines Ltd · Customer since 05 Jan 2025'),
        'be.visible',
      )
      twd.should(
        await screenDom.findByRole('tab', { name: 'Overview', selected: true }),
        'be.visible',
      )
      twd.should(await screenDom.findByText('ada.lovelace@example.com'), 'be.visible')
      twd.should(await screenDom.findByText('+34 600 100 200'), 'be.visible')
      twd.should(await screenDom.findByText('Madrid, Spain'), 'be.visible')
    })

    it('should list the orders of the customer, newest first, in the orders tab', async () => {
      await openCustomer()

      await userEvent.click(await screenDom.findByRole('tab', { name: 'Orders' }))
      await twd.waitForRequest('getCustomerOrders')

      const table = await screenDom.findByRole('table', { name: 'Customer orders' })
      twd.should(table, 'be.visible')
      const paid = await screenDom.findByRole('row', { name: /ORD-1003/ })
      twd.should(paid, 'contain.text', 'Paid')
      twd.should(paid, 'contain.text', '€489.00')
      twd.should(paid, 'contain.text', '02 Jan 2026')
      twd.should(await screenDom.findByRole('row', { name: /ORD-1007/ }), 'contain.text', '€99.00')
      twd.should(
        await screenDom.findByRole('link', { name: 'ORD-1003' }),
        'have.attr',
        'href',
        '/orders/1003',
      )
    })

    it('should say when the customer has no orders', async () => {
      await openCustomer(alan, [])

      await userEvent.click(await screenDom.findByRole('tab', { name: 'Orders' }))
      await twd.waitForRequest('getCustomerOrders')

      twd.should(await screenDom.findByText('This customer has no orders yet'), 'be.visible')
    })

    it('should say the customer does not exist when the server answers 404', async () => {
      await mockCustomer(ada, 404)
      await twd.visit('/customers/1')
      await twd.waitForRequest('getCustomer')

      twd.should(
        await screenDom.findByRole('heading', { name: 'Customer not found' }),
        'be.visible',
      )
      twd.should(await screenDom.findByRole('link', { name: 'Back to customers' }), 'be.visible')
    })

    it('should show an error for any other failure', async () => {
      await mockCustomer(ada, 500)
      await twd.visit('/customers/1')
      await twd.waitForRequest('getCustomer')

      twd.should(await screenDom.findByRole('alert'), 'contain.text', 'Could not load the customer')
    })
  })

  describe('Changing a customer', () => {
    it('should edit the contact details in a dialog', async () => {
      await openCustomer()
      const saved = { ...ada, city: 'Seville' }
      await twd.mockRequest('updateCustomer', {
        method: 'PATCH',
        url: '/api/customers/1',
        response: saved,
      })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Edit' }))
      twd.should(
        await screenDomGlobal.findByRole('dialog', { name: 'Edit Ada Lovelace' }),
        'be.visible',
      )
      twd.should(await screenDomGlobal.findByLabelText('Email'), 'have.value', ada.email)
      const city = await screenDomGlobal.findByLabelText('City')
      await userEvent.clear(city)
      await userEvent.type(city, 'Seville')
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Save changes' }))
      const rule = await twd.waitForRequest('updateCustomer')

      expect(rule.request).to.deep.equal({
        name: 'Ada Lovelace',
        email: 'ada.lovelace@example.com',
        company: 'Analytical Engines Ltd',
        phone: '+34 600 100 200',
        city: 'Seville',
        country: 'Spain',
      })
      await twd.waitFor(() => {
        expect(screenDomGlobal.queryByRole('dialog')).to.equal(null)
      })
      twd.should(await screenDom.findByText('Ada Lovelace saved'), 'be.visible')
      twd.should(await screenDom.findByText('Seville, Spain'), 'be.visible')
    })

    it('should deactivate an active customer', async () => {
      await openCustomer()
      await twd.mockRequest('changeStatus', {
        method: 'PATCH',
        url: '/api/customers/1',
        response: { ...ada, status: 'inactive' },
      })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Deactivate' }))
      const rule = await twd.waitForRequest('changeStatus')

      expect(rule.request).to.deep.equal({ status: 'inactive' })
      twd.should(await screenDom.findByText('Ada Lovelace deactivated'), 'be.visible')
      const heading = await screenDom.findByRole('heading', { name: /Ada Lovelace/, level: 1 })
      twd.should(heading, 'contain.text', 'Inactive')
      twd.should(await screenDom.findByRole('button', { name: 'Activate' }), 'be.visible')
    })

    it('should activate an inactive customer', async () => {
      await openCustomer(alan)
      await twd.mockRequest('changeStatus', {
        method: 'PATCH',
        url: '/api/customers/3',
        response: { ...alan, status: 'active' },
      })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Activate' }))
      const rule = await twd.waitForRequest('changeStatus')

      expect(rule.request).to.deep.equal({ status: 'active' })
      twd.should(await screenDom.findByRole('button', { name: 'Deactivate' }), 'be.visible')
    })

    it('should keep the status and tell the user when the change fails', async () => {
      await openCustomer()
      await twd.mockRequest('changeStatus', {
        method: 'PATCH',
        url: '/api/customers/1',
        response: { message: 'boom' },
        status: 500,
      })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Deactivate' }))
      await twd.waitForRequest('changeStatus')

      twd.should(await screenDom.findByText('Could not update Ada Lovelace'), 'be.visible')
      twd.should(await screenDom.findByRole('button', { name: 'Deactivate' }), 'be.visible')
    })
  })
})
