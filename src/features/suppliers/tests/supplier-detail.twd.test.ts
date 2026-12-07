import { expect, screenDom, screenDomGlobal, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

import {
  lisbon,
  mockSupplier,
  mockSupplierProducts,
  nordic,
  nordicProducts,
} from './suppliers.mocks'

const openSupplier = async (supplier = nordic, products = nordicProducts) => {
  await mockSupplier(supplier)
  await mockSupplierProducts(supplier.id, products)
  await twd.visit(`/suppliers/${supplier.id}`)
  await twd.waitForRequests(['getSupplier', 'getSupplierProducts'])
}

describe('Suppliers', () => {
  beforeEach(async () => {
    twd.clearRequestMockRules()
    await signInAs(users.admin)
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  describe('Detail', () => {
    it('should show the contact details and the products it supplies', async () => {
      await openSupplier()

      const heading = await screenDom.findByRole('heading', {
        name: /Nordic Furniture AB/,
        level: 1,
      })
      twd.should(heading, 'contain.text', 'Active')
      twd.should(await screenDom.findByText('Astrid Lindqvist'), 'be.visible')
      twd.should(await screenDom.findByText('astrid@nordic.example.com'), 'be.visible')
      twd.should(await screenDom.findByText('+00 555 1000'), 'be.visible')

      const table = await screenDom.findByRole('table', { name: 'Supplied products' })
      twd.should(table, 'be.visible')
      const chair = await screenDom.findByRole('row', { name: /Ergonomic chair/ })
      twd.should(chair, 'contain.text', 'SKU-101')
      twd.should(chair, 'contain.text', '€329.00')
      twd.should(
        await screenDom.findByRole('link', { name: 'Standing desk' }),
        'have.attr',
        'href',
        '/products/1',
      )
    })

    it('should say when the supplier has no products', async () => {
      await openSupplier(lisbon, [])

      twd.should(await screenDom.findByText('This supplier has no products yet'), 'be.visible')
    })

    it('should say the supplier does not exist when the server answers 404', async () => {
      await mockSupplier(nordic, 404)
      await mockSupplierProducts(nordic.id, [])
      await twd.visit('/suppliers/1')
      await twd.waitForRequest('getSupplier')

      twd.should(
        await screenDom.findByRole('heading', { name: 'Supplier not found' }),
        'be.visible',
      )
      twd.should(await screenDom.findByRole('link', { name: 'Back to suppliers' }), 'be.visible')
    })
  })

  describe('Changing a supplier', () => {
    it('should edit the contact details in a dialog', async () => {
      await openSupplier()
      const saved = { ...nordic, contactName: 'Erik Nilsson' }
      await twd.mockRequest('updateSupplier', {
        method: 'PATCH',
        url: '/api/suppliers/1',
        response: saved,
      })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Edit' }))
      twd.should(
        await screenDomGlobal.findByRole('dialog', { name: 'Edit Nordic Furniture AB' }),
        'be.visible',
      )
      const contact = await screenDomGlobal.findByLabelText('Contact name')
      twd.should(contact, 'have.value', 'Astrid Lindqvist')
      await userEvent.clear(contact)
      await userEvent.type(contact, 'Erik Nilsson')
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Save changes' }))
      const rule = await twd.waitForRequest('updateSupplier')

      expect(rule.request).to.deep.equal({
        name: 'Nordic Furniture AB',
        contactName: 'Erik Nilsson',
        email: 'astrid@nordic.example.com',
        phone: '+00 555 1000',
        country: 'Sweden',
      })
      await twd.waitFor(() => {
        expect(screenDomGlobal.queryByRole('dialog')).to.equal(null)
      })
      twd.should(await screenDom.findByText('Nordic Furniture AB saved'), 'be.visible')
      twd.should(await screenDom.findByText('Erik Nilsson'), 'be.visible')
    })

    it('should deactivate a supplier only after the user confirms', async () => {
      await openSupplier()
      await twd.mockRequest('setActive', {
        method: 'PATCH',
        url: '/api/suppliers/1',
        response: { ...nordic, active: false },
      })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Deactivate' }))
      twd.should(
        await screenDomGlobal.findByRole('alertdialog', {
          name: 'Deactivate Nordic Furniture AB?',
        }),
        'be.visible',
      )
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Keep it' }))
      await twd.waitFor(() => {
        expect(screenDomGlobal.queryByRole('alertdialog')).to.equal(null)
      })
      expect(twd.getRequestCount('setActive')).to.equal(0)

      await userEvent.click(await screenDom.findByRole('button', { name: 'Deactivate' }))
      await screenDomGlobal.findByRole('alertdialog', { name: 'Deactivate Nordic Furniture AB?' })
      // The page behind the dialog is aria-hidden, so the only visible "Deactivate" is the confirm button.
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Deactivate' }))
      const rule = await twd.waitForRequest('setActive')

      expect(rule.request).to.deep.equal({ active: false })
      twd.should(await screenDom.findByText('Nordic Furniture AB deactivated'), 'be.visible')
      const heading = await screenDom.findByRole('heading', {
        name: /Nordic Furniture AB/,
        level: 1,
      })
      twd.should(heading, 'contain.text', 'Inactive')
      twd.should(await screenDom.findByRole('button', { name: 'Reactivate' }), 'be.visible')
    })

    it('should reactivate an inactive supplier', async () => {
      await openSupplier(lisbon, [])
      await twd.mockRequest('setActive', {
        method: 'PATCH',
        url: '/api/suppliers/5',
        response: { ...lisbon, active: true },
      })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Reactivate' }))
      const rule = await twd.waitForRequest('setActive')

      expect(rule.request).to.deep.equal({ active: true })
      twd.should(await screenDom.findByText('Lisbon Paper Works reactivated'), 'be.visible')
      twd.should(await screenDom.findByRole('button', { name: 'Deactivate' }), 'be.visible')
    })

    it('should keep the supplier active and tell the user when deactivating fails', async () => {
      await openSupplier()
      await twd.mockRequest('setActive', {
        method: 'PATCH',
        url: '/api/suppliers/1',
        response: { message: 'boom' },
        status: 500,
      })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Deactivate' }))
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Deactivate' }))
      await twd.waitForRequest('setActive')

      twd.should(await screenDom.findByText('Could not update Nordic Furniture AB'), 'be.visible')
      const heading = await screenDom.findByRole('heading', {
        name: /Nordic Furniture AB/,
        level: 1,
      })
      twd.should(heading, 'contain.text', 'Active')
    })
  })
})
