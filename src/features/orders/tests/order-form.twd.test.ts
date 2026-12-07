import { expect, screenDom, screenDomGlobal, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

import { draftOrder, mockCustomers, mockNotes, mockOrder, shippedOrder } from './orders.mocks'

const created = {
  id: 1033,
  customerId: 2,
  customerName: 'Grace Hopper',
  status: 'draft',
  createdAt: '2026-12-06T10:00:00.000Z',
  lines: [
    { product: 'USB-C dock', quantity: 2, unitPrice: 189 },
    { product: 'Desk lamp', quantity: 1, unitPrice: 59.9 },
  ],
}

const fillLine = async (position: number, product: string, quantity: string, price: string) => {
  const line = await screenDom.findByRole('group', { name: `Line ${position}` })
  const [productInput, quantityInput, priceInput] = line.querySelectorAll('input')
  await userEvent.clear(productInput!)
  await userEvent.type(productInput!, product)
  await userEvent.clear(quantityInput!)
  await userEvent.type(quantityInput!, quantity)
  await userEvent.clear(priceInput!)
  await userEvent.type(priceInput!, price)
}

const chooseCustomer = async (name: string) => {
  await userEvent.click(await screenDom.findByRole('combobox', { name: 'Customer' }))
  await userEvent.click(await screenDomGlobal.findByRole('option', { name }))
}

describe('Order form', () => {
  beforeEach(async () => {
    twd.clearRequestMockRules()
    await signInAs(users.admin)
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  describe('Creating an order', () => {
    it('should create a draft with every line and open it', async () => {
      await mockCustomers()
      await twd.mockRequest('createOrder', {
        method: 'POST',
        url: '/api/orders',
        response: created,
        status: 201,
      })
      await mockOrder(created as typeof draftOrder)
      await mockNotes(created.id, [])
      await twd.visit('/orders/new')
      await twd.waitForRequest('getCustomers')

      await chooseCustomer('Grace Hopper')
      await fillLine(1, 'USB-C dock', '2', '189')
      await userEvent.click(await screenDom.findByRole('button', { name: 'Add line' }))
      await fillLine(2, 'Desk lamp', '1', '59.90')
      twd.should(await screenDom.findByText('€437.90'), 'be.visible')

      await userEvent.click(await screenDom.findByRole('button', { name: 'Create order' }))
      const rule = await twd.waitForRequest('createOrder')

      expect(rule.request).to.deep.include({
        customerId: 2,
        customerName: 'Grace Hopper',
        status: 'draft',
      })
      expect(rule.request.lines).to.deep.equal(created.lines)
      twd.should(await screenDom.findByText('ORD-1033 created'), 'be.visible')
      await twd.url().should('contain.url', '/orders/1033')
      await twd.waitForRequests(['getOrder', 'getNotes'])
      twd.should(
        await screenDom.findByRole('heading', { name: /ORD-1033/, level: 1 }),
        'be.visible',
      )
    })

    it('should not send anything while the form is invalid', async () => {
      await mockCustomers()
      await twd.mockRequest('createOrder', {
        method: 'POST',
        url: '/api/orders',
        response: created,
        status: 201,
      })
      await twd.visit('/orders/new')
      await twd.waitForRequest('getCustomers')

      await fillLine(1, ' ', '0', '-5')
      await userEvent.click(await screenDom.findByRole('button', { name: 'Create order' }))

      twd.should(await screenDom.findByText('Choose a customer'), 'be.visible')
      twd.should(await screenDom.findByText('Enter a product'), 'be.visible')
      twd.should(await screenDom.findByText('At least 1'), 'be.visible')
      twd.should(await screenDom.findByText('Cannot be negative'), 'be.visible')
      expect(twd.getRequestCount('createOrder')).to.equal(0)
    })

    it('should add and remove lines but always keep one', async () => {
      await mockCustomers()
      await twd.visit('/orders/new')
      await twd.waitForRequest('getCustomers')

      twd.should(await screenDom.findByRole('button', { name: 'Remove line 1' }), 'be.disabled')
      await userEvent.click(await screenDom.findByRole('button', { name: 'Add line' }))
      await userEvent.click(await screenDom.findByRole('button', { name: 'Add line' }))
      expect(await screenDom.findAllByRole('group', { name: /^Line / })).to.have.length(3)

      await userEvent.click(await screenDom.findByRole('button', { name: 'Remove line 2' }))
      expect(await screenDom.findAllByRole('group', { name: /^Line / })).to.have.length(2)
      twd.should(await screenDom.findByRole('button', { name: 'Remove line 1' }), 'be.enabled')
    })

    it('should keep what the user typed when the server rejects the order', async () => {
      await mockCustomers()
      await twd.mockRequest('createOrder', {
        method: 'POST',
        url: '/api/orders',
        response: { message: 'boom' },
        status: 500,
      })
      await twd.visit('/orders/new')
      await twd.waitForRequest('getCustomers')

      await chooseCustomer('Ada Lovelace')
      await fillLine(1, 'Whiteboard', '1', '89')
      await userEvent.click(await screenDom.findByRole('button', { name: 'Create order' }))
      await twd.waitForRequest('createOrder')

      twd.should(await screenDom.findByText('Could not create the order'), 'be.visible')
      await twd.url().should('contain.url', '/orders/new')
      twd.should(await screenDom.findByLabelText('Product'), 'have.value', 'Whiteboard')
    })
  })

  describe('Editing an order', () => {
    it('should load the draft, save the changes and go back to it', async () => {
      await mockCustomers()
      await mockOrder(draftOrder)
      await mockNotes(draftOrder.id, [])
      const saved = {
        ...draftOrder,
        lines: [
          { product: 'Standing desk', quantity: 3, unitPrice: 489 },
          { product: 'Wireless mouse', quantity: 2, unitPrice: 49.5 },
        ],
      }
      await twd.mockRequest('updateOrder', {
        method: 'PATCH',
        url: '/api/orders/1001',
        response: saved,
      })
      await twd.visit('/orders/1001/edit')
      await twd.waitForRequests(['getOrder', 'getCustomers'])

      twd.should(await screenDom.findByRole('heading', { name: 'Edit ORD-1001' }), 'be.visible')
      twd.should(
        await screenDom.findByRole('combobox', { name: 'Customer' }),
        'contain.text',
        'Ada Lovelace',
      )
      twd.should(await screenDom.findByText('€588.00'), 'be.visible')

      await fillLine(1, 'Standing desk', '3', '489')
      twd.should(await screenDom.findByText('€1,566.00'), 'be.visible')
      // After saving, the detail page loads the order again and gets the saved version.
      await mockOrder(saved)
      await userEvent.click(await screenDom.findByRole('button', { name: 'Save changes' }))
      const rule = await twd.waitForRequest('updateOrder')

      expect(rule.request).to.deep.equal({
        customerId: 1,
        customerName: 'Ada Lovelace',
        lines: saved.lines,
      })
      twd.should(await screenDom.findByText('ORD-1001 saved'), 'be.visible')
      await twd.url().should('contain.url', '/orders/1001')
      await twd.waitForRequest('getNotes')
      const total = await screenDom.findByRole('row', { name: /Total/ })
      twd.should(total, 'contain.text', '€1,566.00')
    })

    it('should refuse to edit an order that is no longer a draft', async () => {
      await mockCustomers()
      await mockOrder(shippedOrder)
      await twd.visit('/orders/1002/edit')
      await twd.waitForRequest('getOrder')

      twd.should(
        await screenDom.findByRole('heading', { name: 'ORD-1002 can no longer be edited' }),
        'be.visible',
      )
      expect(screenDom.queryByRole('button', { name: 'Save changes' })).to.equal(null)
    })
  })
})
