import { expect, screenDom, screenDomGlobal, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

import {
  barcelona,
  barcelonaStock,
  lisbon,
  madrid,
  madridStock,
  mockStock,
  mockWarehouse,
  mockWarehouses,
  transferOf,
} from './warehouses.mocks'

import type { StockItem } from '../types'

const openMadrid = async () => {
  await mockWarehouse(madrid)
  await mockStock(madridStock)
  await twd.visit('/warehouses/1')
  await twd.waitForRequests(['getWarehouse', 'getStock'])
}

const openTransfer = async () => {
  await mockWarehouses([barcelona, lisbon, madrid])
  await userEvent.click(await screenDom.findByRole('button', { name: 'Transfer stock' }))
  await twd.waitForRequest('getWarehouses')
  return screenDomGlobal.findByRole('dialog', { name: 'Transfer stock' })
}

const choose = async (field: string, option: string) => {
  await userEvent.click(await screenDomGlobal.findByRole('combobox', { name: field }))
  await userEvent.click(await screenDomGlobal.findByRole('option', { name: option }))
}

const fillQuantity = async (quantity: string) => {
  const input = await screenDomGlobal.findByLabelText('Quantity')
  await userEvent.clear(input)
  await userEvent.type(input, quantity)
}

/** The transfer, and taking the units out of `source`, the stock row it leaves from. */
const mockTransferWrites = async (source: StockItem, toWarehouseId: number, quantity: number) => {
  await twd.mockRequest('createTransfer', {
    method: 'POST',
    url: '/api/transfers',
    response: transferOf(source, toWarehouseId, quantity),
    status: 201,
  })
  await twd.mockRequest('decreaseSource', {
    method: 'PATCH',
    url: `/api/stock/${source.id}`,
    response: { ...source, quantity: source.quantity - quantity },
  })
}

describe('Warehouses', () => {
  beforeEach(async () => {
    twd.clearRequestMockRules()
    await signInAs(users.admin)
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  describe('Detail', () => {
    it('should list the stock of the warehouse and filter it by product', async () => {
      await openMadrid()

      twd.should(
        await screenDom.findByRole('heading', { name: 'Madrid Central', level: 1 }),
        'be.visible',
      )
      twd.should(await screenDom.findByText('MAD-1 · Madrid, Spain'), 'be.visible')
      const mouse = await screenDom.findByRole('row', { name: /Wireless mouse/ })
      twd.should(mouse, 'contain.text', 'SKU-105')
      twd.should(mouse, 'contain.text', '1,200')
      twd.should(await screenDom.findByRole('row', { name: /Standing desk/ }), 'be.visible')

      await userEvent.type(await screenDom.findByLabelText('Filter products'), 'MOUSE')
      await twd.waitFor(() => {
        expect(screenDom.queryByRole('row', { name: /Standing desk/ })).to.equal(null)
      })
      twd.should(await screenDom.findByRole('row', { name: /Wireless mouse/ }), 'be.visible')

      await userEvent.type(await screenDom.findByLabelText('Filter products'), 'pad')
      twd.should(await screenDom.findByText('No products match the filter'), 'be.visible')
      expect(twd.getRequestCount('getStock')).to.equal(1)
    })

    it('should say when the warehouse holds no stock', async () => {
      await mockWarehouse(lisbon)
      await twd.mockRequest('getStock', {
        method: 'GET',
        url: '/api/stock?warehouseId=3&_sort=productName&_order=asc',
        response: [],
      })
      await twd.visit('/warehouses/3')
      await twd.waitForRequests(['getWarehouse', 'getStock'])

      twd.should(await screenDom.findByText('No stock in this warehouse'), 'be.visible')
      twd.should(await screenDom.findByRole('button', { name: 'Transfer stock' }), 'be.disabled')
    })

    it('should say the warehouse does not exist when the server answers 404', async () => {
      await mockWarehouse(madrid, 404)
      await mockStock([])
      await twd.visit('/warehouses/1')
      await twd.waitForRequest('getWarehouse')

      twd.should(
        await screenDom.findByRole('heading', { name: 'Warehouse not found' }),
        'be.visible',
      )
      twd.should(await screenDom.findByRole('link', { name: 'Back to warehouses' }), 'be.visible')
    })
  })

  describe('Transferring stock', () => {
    it('should move units into the stock the destination already has', async () => {
      await openMadrid()
      const dialog = await openTransfer()
      twd.should(dialog, 'contain.text', 'Move units from Madrid Central to another warehouse.')

      await mockTransferWrites(madridStock[1]!, 2, 5)
      await twd.mockRequest('findDestinationStock', {
        method: 'GET',
        url: '/api/stock?warehouseId=2&productId=5',
        response: barcelonaStock,
      })
      await twd.mockRequest('increaseDestination', {
        method: 'PATCH',
        url: '/api/stock/20',
        response: { ...barcelonaStock[0], quantity: 305 },
      })
      await mockStock([madridStock[0]!, { ...madridStock[1]!, quantity: 1195 }])

      await choose('Product', 'Wireless mouse')
      twd.should(await screenDomGlobal.findByText('1,200 available'), 'be.visible')
      // The source is not a destination.
      await userEvent.click(await screenDomGlobal.findByRole('combobox', { name: 'Destination' }))
      expect(screenDomGlobal.queryByRole('option', { name: 'Madrid Central' })).to.equal(null)
      await userEvent.click(await screenDomGlobal.findByRole('option', { name: 'Barcelona Port' }))
      await fillQuantity('5')
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Transfer' }))

      const transfer = await twd.waitForRequest('createTransfer')
      expect(transfer.request).to.deep.include({
        productId: 5,
        productName: 'Wireless mouse',
        fromWarehouseId: 1,
        toWarehouseId: 2,
        quantity: 5,
      })
      expect(transfer.request.createdAt).to.be.a('string')
      const source = await twd.waitForRequest('decreaseSource')
      expect(source.request).to.deep.equal({ quantity: 1195 })
      await twd.waitForRequest('findDestinationStock')
      const destination = await twd.waitForRequest('increaseDestination')
      expect(destination.request).to.deep.equal({ quantity: 305 })
      await twd.waitForRequest('getStock')

      twd.should(await screenDom.findByText('Moved 5 × Wireless mouse'), 'be.visible')
      await twd.waitFor(() => {
        expect(screenDomGlobal.queryByRole('dialog')).to.equal(null)
      })
      twd.should(
        await screenDom.findByRole('row', { name: /Wireless mouse/ }),
        'contain.text',
        '1,195',
      )
    })

    it('should create the stock row when the destination does not have the product', async () => {
      await openMadrid()
      await openTransfer()

      await mockTransferWrites(madridStock[0]!, 3, 10)
      await twd.mockRequest('findDestinationStock', {
        method: 'GET',
        url: '/api/stock?warehouseId=3&productId=1',
        response: [],
      })
      await twd.mockRequest('createDestination', {
        method: 'POST',
        url: '/api/stock',
        response: {
          id: 40,
          warehouseId: 3,
          productId: 1,
          productName: 'Standing desk',
          sku: 'SKU-101',
          quantity: 10,
        },
        status: 201,
      })
      await mockStock([{ ...madridStock[0]!, quantity: 24 }, madridStock[1]!])

      await choose('Product', 'Standing desk')
      await choose('Destination', 'Lisbon Hub')
      await fillQuantity('10')
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Transfer' }))

      await twd.waitForRequest('createTransfer')
      const source = await twd.waitForRequest('decreaseSource')
      expect(source.request).to.deep.equal({ quantity: 24 })
      await twd.waitForRequest('findDestinationStock')
      const created = await twd.waitForRequest('createDestination')
      expect(created.request).to.deep.equal({
        warehouseId: 3,
        productId: 1,
        productName: 'Standing desk',
        sku: 'SKU-101',
        quantity: 10,
      })
      await twd.waitForRequest('getStock')
      twd.should(await screenDom.findByRole('row', { name: /Standing desk/ }), 'contain.text', '24')
    })

    it('should not send anything while the transfer is invalid', async () => {
      await openMadrid()
      await openTransfer()
      await mockTransferWrites(madridStock[0]!, 2, 35)

      await fillQuantity('0')
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Transfer' }))
      twd.should(await screenDomGlobal.findByText('Choose a product'), 'be.visible')
      twd.should(await screenDomGlobal.findByText('Choose a destination'), 'be.visible')
      twd.should(await screenDomGlobal.findByText('At least 1'), 'be.visible')

      await choose('Product', 'Standing desk')
      await choose('Destination', 'Barcelona Port')
      await fillQuantity('35')
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Transfer' }))
      twd.should(await screenDomGlobal.findByText('Only 34 available'), 'be.visible')
      expect(twd.getRequestCount('createTransfer')).to.equal(0)
      expect(twd.getRequestCount('decreaseSource')).to.equal(0)
    })

    it('should keep the dialog open and tell the user when the transfer fails', async () => {
      await openMadrid()
      await openTransfer()
      await twd.mockRequest('createTransfer', {
        method: 'POST',
        url: '/api/transfers',
        response: { message: 'boom' },
        status: 500,
      })

      await choose('Product', 'Standing desk')
      await choose('Destination', 'Barcelona Port')
      await fillQuantity('2')
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Transfer' }))
      await twd.waitForRequest('createTransfer')

      twd.should(await screenDomGlobal.findByText('Could not transfer the stock'), 'be.visible')
      twd.should(
        await screenDomGlobal.findByRole('dialog', { name: 'Transfer stock' }),
        'be.visible',
      )
      expect(twd.getRequestCount('getStock')).to.equal(1)
    })
  })
})
