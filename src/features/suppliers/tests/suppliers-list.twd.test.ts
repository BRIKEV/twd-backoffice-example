import { expect, screenDom, screenDomGlobal, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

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

const fill = async (label: string, value: string) => {
  const input = await screenDomGlobal.findByLabelText(label)
  await userEvent.clear(input)
  await userEvent.type(input, value)
}

describe('Suppliers', () => {
  beforeEach(async () => {
    twd.clearRequestMockRules()
    await signInAs(users.admin)
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  describe('List', () => {
    it('should show the suppliers by name with their contact, email, country and status', async () => {
      await mockSuppliers([lisbon, nordic], { url: LIST_URL })
      await twd.visit('/suppliers')
      await twd.waitForRequest('getSuppliers')

      const nordicRow = await screenDom.findByRole('row', { name: /Nordic Furniture AB/ })
      twd.should(nordicRow, 'contain.text', 'Astrid Lindqvist')
      twd.should(nordicRow, 'contain.text', 'astrid@nordic.example.com')
      twd.should(nordicRow, 'contain.text', 'Sweden')
      twd.should(nordicRow, 'contain.text', 'Active')
      const lisbonRow = await screenDom.findByRole('row', { name: /Lisbon Paper Works/ })
      twd.should(lisbonRow, 'contain.text', 'Inactive')
      twd.should(await screenDom.findByText('Showing 1–2 of 2 suppliers'), 'be.visible')
    })

    it('should search on the server and keep the term in the URL', async () => {
      await mockSuppliers([lisbon, nordic])
      await twd.visit('/suppliers')
      await twd.waitForRequest('getSuppliers')

      await mockSuppliers([nordic], { url: `${LIST_URL}&q=nordic` })
      await userEvent.type(await screenDom.findByLabelText('Search suppliers'), 'nordic')
      await userEvent.click(await screenDom.findByRole('button', { name: 'Search' }))
      await twd.waitForRequest('getSuppliers')

      await twd.waitFor(() => {
        expect(screenDom.queryByRole('row', { name: /Lisbon Paper Works/ })).to.equal(null)
      })
      twd.should(await screenDom.findByRole('row', { name: /Nordic Furniture AB/ }), 'be.visible')
      await twd.url().should('contain.url', '/suppliers?search=nordic')
    })

    it('should ask for inactive suppliers only when filtering by inactive', async () => {
      await mockSuppliers([lisbon, nordic])
      await twd.visit('/suppliers')
      await twd.waitForRequest('getSuppliers')

      await mockSuppliers([lisbon], { url: `${LIST_URL}&active=false` })
      await userEvent.click(await screenDom.findByRole('combobox', { name: 'Filter by status' }))
      await userEvent.click(await screenDomGlobal.findByRole('option', { name: 'Inactive' }))
      await twd.waitForRequest('getSuppliers')

      await twd.waitFor(() => {
        expect(screenDom.queryByRole('row', { name: /Nordic Furniture AB/ })).to.equal(null)
      })
      twd.should(await screenDom.findByRole('row', { name: /Lisbon Paper Works/ }), 'be.visible')
      await twd.url().should('contain.url', '/suppliers?status=inactive')
    })

    it('should read the active filter from the URL when the page is opened', async () => {
      await mockSuppliers([nordic], { url: `${LIST_URL}&active=true` })
      await twd.visit('/suppliers?status=active')
      await twd.waitForRequest('getSuppliers')

      twd.should(await screenDom.findByRole('row', { name: /Nordic Furniture AB/ }), 'be.visible')
      twd.should(
        await screenDom.findByRole('combobox', { name: 'Filter by status' }),
        'contain.text',
        'Active',
      )
    })

    it('should say there are no suppliers yet when the list is empty', async () => {
      await mockSuppliers([])
      await twd.visit('/suppliers')
      await twd.waitForRequest('getSuppliers')

      twd.should(await screenDom.findByText('No suppliers yet'), 'be.visible')
    })

    it('should show an error when the list fails and load it again on retry', async () => {
      await mockSuppliers([], { status: 500 })
      await twd.visit('/suppliers')
      await twd.waitForRequest('getSuppliers')

      twd.should(await screenDom.findByRole('alert'), 'contain.text', 'Could not load suppliers')

      await mockSuppliers([nordic])
      await userEvent.click(await screenDom.findByRole('button', { name: 'Retry' }))
      await twd.waitForRequest('getSuppliers')

      twd.should(await screenDom.findByRole('row', { name: /Nordic Furniture AB/ }), 'be.visible')
      expect(screenDom.queryByRole('alert')).to.equal(null)
    })
  })

  describe('Creating a supplier', () => {
    it('should add an active supplier and open it', async () => {
      await mockSuppliers([nordic])
      await twd.mockRequest('createSupplier', {
        method: 'POST',
        url: '/api/suppliers',
        response: created,
        status: 201,
      })
      await mockSupplier(created)
      await mockSupplierProducts(created.id, [])
      await twd.visit('/suppliers')
      await twd.waitForRequest('getSuppliers')

      await userEvent.click(await screenDom.findByRole('button', { name: 'New supplier' }))
      twd.should(await screenDomGlobal.findByRole('dialog', { name: 'New supplier' }), 'be.visible')
      await fill('Name', 'Atlas Office Supply')
      await fill('Contact name', 'Nadia Benali')
      await fill('Email', 'nadia@atlas.example.com')
      await fill('Phone', '+00 555 7000')
      await fill('Country', 'Morocco')
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Add supplier' }))
      const rule = await twd.waitForRequest('createSupplier')

      expect(rule.request).to.deep.equal({
        name: 'Atlas Office Supply',
        contactName: 'Nadia Benali',
        email: 'nadia@atlas.example.com',
        phone: '+00 555 7000',
        country: 'Morocco',
        active: true,
      })
      await twd.waitForRequests(['getSupplier', 'getSupplierProducts'])
      twd.should(await screenDom.findByText('Atlas Office Supply added'), 'be.visible')
      await twd.url().should('contain.url', '/suppliers/7')
      twd.should(
        await screenDom.findByRole('heading', { name: /Atlas Office Supply/, level: 1 }),
        'be.visible',
      )
    })

    it('should not send anything while the form is invalid', async () => {
      await mockSuppliers([nordic])
      await twd.mockRequest('createSupplier', {
        method: 'POST',
        url: '/api/suppliers',
        response: created,
        status: 201,
      })
      await twd.visit('/suppliers')
      await twd.waitForRequest('getSuppliers')

      await userEvent.click(await screenDom.findByRole('button', { name: 'New supplier' }))
      await fill('Email', 'nadia@')
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Add supplier' }))

      twd.should(await screenDomGlobal.findByText('Enter a name'), 'be.visible')
      twd.should(await screenDomGlobal.findByText('Enter a contact name'), 'be.visible')
      twd.should(await screenDomGlobal.findByText('Enter a valid email'), 'be.visible')
      expect(twd.getRequestCount('createSupplier')).to.equal(0)
    })
  })
})
