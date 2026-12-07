import { expect, screenDom, screenDomGlobal, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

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

const fill = async (label: string, value: string) => {
  const input = await screenDomGlobal.findByLabelText(label)
  await userEvent.clear(input)
  await userEvent.type(input, value)
}

describe('Customers', () => {
  beforeEach(async () => {
    twd.clearRequestMockRules()
    await signInAs(users.admin)
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  describe('List', () => {
    it('should show the customers by name, ten at a time, with their company, email, city and status', async () => {
      await mockCustomers([ada, alan], { url: LIST_URL })
      await twd.visit('/customers')
      await twd.waitForRequest('getCustomers')

      const adaRow = await screenDom.findByRole('row', { name: /Ada Lovelace/ })
      twd.should(adaRow, 'contain.text', 'Analytical Engines Ltd')
      twd.should(adaRow, 'contain.text', 'ada.lovelace@example.com')
      twd.should(adaRow, 'contain.text', 'Madrid')
      twd.should(adaRow, 'contain.text', 'Active')
      twd.should(
        await screenDom.findByRole('row', { name: /Alan Turing/ }),
        'contain.text',
        'Inactive',
      )
      twd.should(await screenDom.findByText('Showing 1–2 of 2 customers'), 'be.visible')
    })

    it('should search on the server and keep the term in the URL', async () => {
      await mockCustomers([ada, alan])
      await twd.visit('/customers')
      await twd.waitForRequest('getCustomers')

      await mockCustomers([alan], { url: `${LIST_URL}&q=turing` })
      await userEvent.type(await screenDom.findByLabelText('Search customers'), 'turing')
      await userEvent.click(await screenDom.findByRole('button', { name: 'Search' }))
      await twd.waitForRequest('getCustomers')

      await twd.waitFor(() => {
        expect(screenDom.queryByRole('row', { name: /Ada Lovelace/ })).to.equal(null)
      })
      twd.should(await screenDom.findByRole('row', { name: /Alan Turing/ }), 'be.visible')
      await twd.url().should('contain.url', '/customers?search=turing')
    })

    it('should filter by status and keep it in the URL', async () => {
      await mockCustomers([ada, alan])
      await twd.visit('/customers')
      await twd.waitForRequest('getCustomers')

      await mockCustomers([alan], { url: `${LIST_URL}&status=inactive` })
      await userEvent.click(await screenDom.findByRole('combobox', { name: 'Filter by status' }))
      await userEvent.click(await screenDomGlobal.findByRole('option', { name: 'Inactive' }))
      await twd.waitForRequest('getCustomers')

      await twd.waitFor(() => {
        expect(screenDom.queryByRole('row', { name: /Ada Lovelace/ })).to.equal(null)
      })
      twd.should(await screenDom.findByRole('row', { name: /Alan Turing/ }), 'be.visible')
      await twd.url().should('contain.url', '/customers?status=inactive')
    })

    it('should read the filters from the URL when the page is opened', async () => {
      await mockCustomers([ada], { url: `${LIST_URL}&q=ada&status=active` })
      await twd.visit('/customers?search=ada&status=active')
      await twd.waitForRequest('getCustomers')

      twd.should(await screenDom.findByRole('row', { name: /Ada Lovelace/ }), 'be.visible')
      twd.should(await screenDom.findByLabelText('Search customers'), 'have.value', 'ada')
      twd.should(
        await screenDom.findByRole('combobox', { name: 'Filter by status' }),
        'contain.text',
        'Active',
      )
    })

    it('should offer to clear the filters when nothing matches them', async () => {
      await mockCustomers([])
      await twd.visit('/customers?search=nobody')
      await twd.waitForRequest('getCustomers')

      twd.should(await screenDom.findByText('No customers match your filters'), 'be.visible')

      await mockCustomers([ada], { url: LIST_URL })
      await userEvent.click(await screenDom.findByRole('button', { name: 'Clear filters' }))
      await twd.waitForRequest('getCustomers')

      twd.should(await screenDom.findByRole('row', { name: /Ada Lovelace/ }), 'be.visible')
      await twd.url().should('eq', `${window.location.origin}/customers`)
    })

    it('should say there are no customers yet when the list is empty', async () => {
      await mockCustomers([])
      await twd.visit('/customers')
      await twd.waitForRequest('getCustomers')

      twd.should(await screenDom.findByText('No customers yet'), 'be.visible')
      expect(screenDom.queryByRole('button', { name: 'Clear filters' })).to.equal(null)
    })

    it('should show an error when the list fails and load it again on retry', async () => {
      await mockCustomers([], { status: 500 })
      await twd.visit('/customers')
      await twd.waitForRequest('getCustomers')

      twd.should(await screenDom.findByRole('alert'), 'contain.text', 'Could not load customers')

      await mockCustomers([ada])
      await userEvent.click(await screenDom.findByRole('button', { name: 'Retry' }))
      await twd.waitForRequest('getCustomers')

      twd.should(await screenDom.findByRole('row', { name: /Ada Lovelace/ }), 'be.visible')
      expect(screenDom.queryByRole('alert')).to.equal(null)
    })
  })

  describe('Creating a customer', () => {
    it('should add an active customer and open it', async () => {
      await mockCustomers([ada])
      await twd.mockRequest('createCustomer', {
        method: 'POST',
        url: '/api/customers',
        response: created,
        status: 201,
      })
      await mockCustomer(created)
      await twd.visit('/customers')
      await twd.waitForRequest('getCustomers')

      await userEvent.click(await screenDom.findByRole('button', { name: 'New customer' }))
      twd.should(await screenDomGlobal.findByRole('dialog', { name: 'New customer' }), 'be.visible')
      await fill('Name', 'Hedy Lamarr')
      await fill('Email', 'hedy@example.com')
      await fill('Company', 'Frequency Hopping Inc')
      await fill('Phone', '+1 555 0100')
      await fill('City', 'Vienna')
      await fill('Country', 'Austria')
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Add customer' }))
      const rule = await twd.waitForRequest('createCustomer')

      expect(rule.request).to.deep.include({
        name: 'Hedy Lamarr',
        email: 'hedy@example.com',
        company: 'Frequency Hopping Inc',
        phone: '+1 555 0100',
        city: 'Vienna',
        country: 'Austria',
        status: 'active',
      })
      expect(rule.request.createdAt).to.be.a('string')
      await twd.waitForRequest('getCustomer')
      twd.should(await screenDom.findByText('Hedy Lamarr added'), 'be.visible')
      await twd.url().should('contain.url', '/customers/11')
      twd.should(
        await screenDom.findByRole('heading', { name: /Hedy Lamarr/, level: 1 }),
        'be.visible',
      )
    })

    it('should not send anything while the form is invalid', async () => {
      await mockCustomers([ada])
      await twd.mockRequest('createCustomer', {
        method: 'POST',
        url: '/api/customers',
        response: created,
        status: 201,
      })
      await twd.visit('/customers')
      await twd.waitForRequest('getCustomers')

      await userEvent.click(await screenDom.findByRole('button', { name: 'New customer' }))
      await fill('Email', 'not-an-email')
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Add customer' }))

      twd.should(await screenDomGlobal.findByText('Enter a name'), 'be.visible')
      twd.should(await screenDomGlobal.findByText('Enter a valid email'), 'be.visible')
      twd.should(await screenDomGlobal.findByText('Enter a country'), 'be.visible')
      twd.should(await screenDomGlobal.findByRole('dialog', { name: 'New customer' }), 'be.visible')
      expect(twd.getRequestCount('createCustomer')).to.equal(0)
    })
  })
})
