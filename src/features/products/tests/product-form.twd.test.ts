import { expect, screenDom, screenDomGlobal, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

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

const fill = async (label: string, value: string) => {
  const input = await screenDom.findByLabelText(label)
  await userEvent.clear(input)
  await userEvent.type(input, value)
}

const choose = async (label: string, option: string) => {
  await userEvent.click(await screenDom.findByRole('combobox', { name: label }))
  await userEvent.click(await screenDomGlobal.findByRole('option', { name: option }))
}

describe('Products', () => {
  beforeEach(async () => {
    twd.clearRequestMockRules()
    await signInAs(users.admin)
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  describe('Creating a product', () => {
    it('should create the product and open it', async () => {
      await mockSuppliers()
      await twd.mockRequest('createProduct', {
        method: 'POST',
        url: '/api/products',
        response: created,
        status: 201,
      })
      await mockProduct(created)
      await twd.visit('/products/new')
      await twd.waitForRequest('getSuppliers')

      await fill('SKU', 'SKU-200')
      await fill('Name', 'Desk lamp')
      await choose('Category', 'Office')
      await choose('Supplier', 'Shenzhen Electronics Co')
      await fill('Price', '59.90')
      await fill('Stock', '25')
      twd.should(
        await screenDom.findByRole('switch', { name: 'Active' }),
        'have.attr',
        'aria-checked',
        'true',
      )
      await userEvent.click(await screenDom.findByRole('button', { name: 'Create product' }))
      const rule = await twd.waitForRequest('createProduct')

      expect(rule.request).to.deep.equal({
        sku: 'SKU-200',
        name: 'Desk lamp',
        category: 'office',
        price: 59.9,
        stock: 25,
        supplierId: 2,
        active: true,
      })
      await twd.waitForRequest('getProduct')
      twd.should(await screenDom.findByText('Desk lamp created'), 'be.visible')
      await twd.url().should('contain.url', '/products/16')
      twd.should(
        await screenDom.findByRole('heading', { name: /Desk lamp/, level: 1 }),
        'be.visible',
      )
    })

    it('should not send anything while the form is invalid', async () => {
      await mockSuppliers()
      await twd.mockRequest('createProduct', {
        method: 'POST',
        url: '/api/products',
        response: created,
        status: 201,
      })
      await twd.visit('/products/new')
      await twd.waitForRequest('getSuppliers')

      await fill('SKU', 'lamp-1')
      await fill('Price', '-1')
      await fill('Stock', '2.5')
      await userEvent.click(await screenDom.findByRole('button', { name: 'Create product' }))

      twd.should(await screenDom.findByText('Use the format SKU-123'), 'be.visible')
      twd.should(await screenDom.findByText('Enter a name'), 'be.visible')
      twd.should(await screenDom.findByText('Choose a category'), 'be.visible')
      twd.should(await screenDom.findByText('Choose a supplier'), 'be.visible')
      twd.should(await screenDom.findByText('Cannot be negative'), 'be.visible')
      twd.should(await screenDom.findByText('Use a whole number'), 'be.visible')
      expect(twd.getRequestCount('createProduct')).to.equal(0)
    })

    it('should ask for a SKU when it is left empty', async () => {
      await mockSuppliers()
      await twd.visit('/products/new')
      await twd.waitForRequest('getSuppliers')

      await userEvent.click(await screenDom.findByRole('button', { name: 'Create product' }))

      twd.should(await screenDom.findByText('Enter a SKU'), 'be.visible')
      twd.should(await screenDom.findByText('Enter a price'), 'be.visible')
      twd.should(await screenDom.findByText('Enter the stock'), 'be.visible')
    })
  })

  describe('Editing a product', () => {
    it('should load the product, archive it and save the new stock', async () => {
      await mockSuppliers()
      await mockProduct(chair)
      const saved = { ...chair, stock: 0, active: false }
      await twd.mockRequest('updateProduct', {
        method: 'PATCH',
        url: '/api/products/2',
        response: saved,
      })
      await twd.visit('/products/2')
      await twd.waitForRequests(['getProduct', 'getSuppliers'])

      const heading = await screenDom.findByRole('heading', { name: /Ergonomic chair/, level: 1 })
      twd.should(heading, 'contain.text', 'Low stock')
      twd.should(await screenDom.findByLabelText('SKU'), 'have.value', 'SKU-101')
      twd.should(
        await screenDom.findByRole('combobox', { name: 'Category' }),
        'contain.text',
        'Furniture',
      )
      twd.should(
        await screenDom.findByRole('combobox', { name: 'Supplier' }),
        'contain.text',
        'Nordic Furniture AB',
      )

      await fill('Stock', '0')
      await userEvent.click(await screenDom.findByRole('switch', { name: 'Active' }))
      await userEvent.click(await screenDom.findByRole('button', { name: 'Save changes' }))
      const rule = await twd.waitForRequest('updateProduct')

      expect(rule.request).to.deep.equal({
        sku: 'SKU-101',
        name: 'Ergonomic chair',
        category: 'furniture',
        price: 329,
        stock: 0,
        supplierId: 1,
        active: false,
      })
      twd.should(await screenDom.findByText('Ergonomic chair saved'), 'be.visible')
      twd.should(
        await screenDom.findByRole('heading', { name: /Ergonomic chair/, level: 1 }),
        'contain.text',
        'Out of stock',
      )
    })

    it('should keep the changes and tell the user when saving fails', async () => {
      await mockSuppliers()
      await mockProduct(chair)
      await twd.mockRequest('updateProduct', {
        method: 'PATCH',
        url: '/api/products/2',
        response: { message: 'boom' },
        status: 500,
      })
      await twd.visit('/products/2')
      await twd.waitForRequests(['getProduct', 'getSuppliers'])

      await fill('Price', '299')
      await userEvent.click(await screenDom.findByRole('button', { name: 'Save changes' }))
      await twd.waitForRequest('updateProduct')

      twd.should(await screenDom.findByText('Could not save Ergonomic chair'), 'be.visible')
      twd.should(await screenDom.findByLabelText('Price'), 'have.value', '299')
    })

    it('should say the product does not exist when the server answers 404', async () => {
      await mockSuppliers()
      await mockProduct(chair, 404)
      await twd.visit('/products/2')
      await twd.waitForRequest('getProduct')

      twd.should(await screenDom.findByRole('heading', { name: 'Product not found' }), 'be.visible')
      twd.should(await screenDom.findByRole('link', { name: 'Back to products' }), 'be.visible')
    })
  })
})
