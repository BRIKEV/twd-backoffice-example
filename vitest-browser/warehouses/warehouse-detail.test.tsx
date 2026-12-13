import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import type { StockItem } from '@/features/warehouses/types'

import { mockApi } from '../support/api'
import { renderApp } from '../support/render'
import { signInAs, users } from '../support/session'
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

const openMadrid = async () => {
  mockWarehouse(madrid)
  const stock = mockStock(madridStock)
  const view = renderApp('/warehouses/1')
  await screen.findByRole('row', { name: /Standing desk/ })
  return { ...view, stock }
}

const openTransfer = async (user: UserEvent) => {
  mockWarehouses([barcelona, lisbon, madrid])
  await user.click(screen.getByRole('button', { name: 'Transfer stock' }))
  const dialog = await screen.findByRole('dialog', { name: 'Transfer stock' })
  // The destinations have loaded once the select is enabled.
  await waitFor(() =>
    expect(within(dialog).getByRole('combobox', { name: 'Destination' })).toBeEnabled(),
  )
  return dialog
}

const choose = async (user: UserEvent, field: string, option: string) => {
  await user.click(screen.getByRole('combobox', { name: field }))
  await user.click(await screen.findByRole('option', { name: option }))
}

const fillQuantity = async (user: UserEvent, quantity: string) => {
  const input = screen.getByLabelText('Quantity')
  await user.clear(input)
  await user.type(input, quantity)
}

/** The transfer, and taking the units out of `source`, the stock row it leaves from. */
const mockTransferWrites = (source: StockItem, toWarehouseId: number, quantity: number) => ({
  transfer: mockApi({
    method: 'POST',
    url: '/api/transfers',
    response: transferOf(source, toWarehouseId, quantity),
    status: 201,
  }),
  source: mockApi({
    method: 'PATCH',
    url: `/api/stock/${source.id}`,
    response: { ...source, quantity: source.quantity - quantity },
  }),
})

describe('Warehouses', () => {
  beforeEach(async () => {
    await signInAs(users.admin)
  })

  describe('Detail', () => {
    it('should list the stock of the warehouse and filter it by product', async () => {
      const { user, stock } = await openMadrid()

      expect(screen.getByRole('heading', { name: 'Madrid Central', level: 1 })).toBeVisible()
      expect(screen.getByText('MAD-1 · Madrid, Spain')).toBeVisible()
      const mouse = screen.getByRole('row', { name: /Wireless mouse/ })
      expect(mouse).toHaveTextContent('SKU-105')
      expect(mouse).toHaveTextContent('1,200')
      expect(screen.getByRole('row', { name: /Standing desk/ })).toBeVisible()

      await user.type(screen.getByLabelText('Filter products'), 'MOUSE')
      await waitFor(() => expect(screen.queryByRole('row', { name: /Standing desk/ })).toBeNull())
      expect(screen.getByRole('row', { name: /Wireless mouse/ })).toBeVisible()

      await user.type(screen.getByLabelText('Filter products'), 'pad')
      await waitFor(() => expect(screen.getByText('No products match the filter')).toBeVisible())
      expect(stock).toHaveLength(1)
    })

    it('should say when the warehouse holds no stock', async () => {
      mockWarehouse(lisbon)
      mockApi({
        method: 'GET',
        url: '/api/stock?warehouseId=3&_sort=productName&_order=asc',
        response: [],
      })
      renderApp('/warehouses/3')

      await waitFor(() => expect(screen.getByText('No stock in this warehouse')).toBeVisible())
      expect(screen.getByRole('button', { name: 'Transfer stock' })).toBeDisabled()
    })

    it('should say the warehouse does not exist when the server answers 404', async () => {
      mockWarehouse(madrid, 404)
      mockStock([])
      renderApp('/warehouses/1')

      await waitFor(() =>
        expect(screen.getByRole('heading', { name: 'Warehouse not found' })).toBeVisible(),
      )
      expect(screen.getByRole('link', { name: 'Back to warehouses' })).toBeVisible()
    })
  })

  describe('Transferring stock', () => {
    it('should move units into the stock the destination already has', async () => {
      const { user } = await openMadrid()
      const dialog = await openTransfer(user)
      expect(dialog).toHaveTextContent('Move units from Madrid Central to another warehouse.')

      const writes = mockTransferWrites(madridStock[1]!, 2, 5)
      const findDestination = mockApi({
        method: 'GET',
        url: '/api/stock?warehouseId=2&productId=5',
        response: barcelonaStock,
      })
      const increaseDestination = mockApi({
        method: 'PATCH',
        url: '/api/stock/20',
        response: { ...barcelonaStock[0], quantity: 305 },
      })
      const stock = mockStock([madridStock[0]!, { ...madridStock[1]!, quantity: 1195 }])

      await choose(user, 'Product', 'Wireless mouse')
      await waitFor(() => expect(screen.getByText('1,200 available')).toBeVisible())
      // The source is not a destination.
      await user.click(screen.getByRole('combobox', { name: 'Destination' }))
      expect(screen.queryByRole('option', { name: 'Madrid Central' })).toBeNull()
      await user.click(await screen.findByRole('option', { name: 'Barcelona Port' }))
      await fillQuantity(user, '5')
      await user.click(screen.getByRole('button', { name: 'Transfer' }))

      await waitFor(() => expect(screen.getByText('Moved 5 × Wireless mouse')).toBeVisible())
      expect(writes.transfer).toHaveLength(1)
      expect(writes.transfer[0]!.body).toMatchObject({
        productId: 5,
        productName: 'Wireless mouse',
        fromWarehouseId: 1,
        toWarehouseId: 2,
        quantity: 5,
      })
      expect(writes.transfer[0]!.body).toHaveProperty('createdAt', expect.any(String))
      expect(writes.source.map((request) => request.body)).toEqual([{ quantity: 1195 }])
      expect(findDestination).toHaveLength(1)
      expect(increaseDestination.map((request) => request.body)).toEqual([{ quantity: 305 }])
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      await waitFor(() =>
        expect(screen.getByRole('row', { name: /Wireless mouse.*1,195/ })).toBeVisible(),
      )
      expect(stock).not.toHaveLength(0)
    })

    it('should create the stock row when the destination does not have the product', async () => {
      const { user } = await openMadrid()
      await openTransfer(user)

      const writes = mockTransferWrites(madridStock[0]!, 3, 10)
      const findDestination = mockApi({
        method: 'GET',
        url: '/api/stock?warehouseId=3&productId=1',
        response: [],
      })
      const createDestination = mockApi({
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
      const stock = mockStock([{ ...madridStock[0]!, quantity: 24 }, madridStock[1]!])

      await choose(user, 'Product', 'Standing desk')
      await choose(user, 'Destination', 'Lisbon Hub')
      await fillQuantity(user, '10')
      await user.click(screen.getByRole('button', { name: 'Transfer' }))

      await waitFor(() =>
        expect(screen.getByRole('row', { name: /Standing desk.*24/ })).toBeVisible(),
      )
      expect(writes.transfer).toHaveLength(1)
      expect(writes.source.map((request) => request.body)).toEqual([{ quantity: 24 }])
      expect(findDestination).toHaveLength(1)
      expect(createDestination.map((request) => request.body)).toEqual([
        {
          warehouseId: 3,
          productId: 1,
          productName: 'Standing desk',
          sku: 'SKU-101',
          quantity: 10,
        },
      ])
      expect(stock).not.toHaveLength(0)
    })

    it('should not send anything while the transfer is invalid', async () => {
      const { user } = await openMadrid()
      await openTransfer(user)
      const writes = mockTransferWrites(madridStock[0]!, 2, 35)

      await fillQuantity(user, '0')
      await user.click(screen.getByRole('button', { name: 'Transfer' }))
      await waitFor(() => expect(screen.getByText('Choose a product')).toBeVisible())
      expect(screen.getByText('Choose a destination')).toBeVisible()
      expect(screen.getByText('At least 1')).toBeVisible()

      await choose(user, 'Product', 'Standing desk')
      await choose(user, 'Destination', 'Barcelona Port')
      await fillQuantity(user, '35')
      await user.click(screen.getByRole('button', { name: 'Transfer' }))
      await waitFor(() => expect(screen.getByText('Only 34 available')).toBeVisible())
      expect(writes.transfer).toHaveLength(0)
      expect(writes.source).toHaveLength(0)
    })

    it('should keep the dialog open and tell the user when the transfer fails', async () => {
      const { user, stock } = await openMadrid()
      await openTransfer(user)
      const transfer = mockApi({
        method: 'POST',
        url: '/api/transfers',
        response: { message: 'boom' },
        status: 500,
      })

      await choose(user, 'Product', 'Standing desk')
      await choose(user, 'Destination', 'Barcelona Port')
      await fillQuantity(user, '2')
      await user.click(screen.getByRole('button', { name: 'Transfer' }))

      await waitFor(() => expect(screen.getByText('Could not transfer the stock')).toBeVisible())
      expect(transfer).toHaveLength(1)
      expect(screen.getByRole('dialog', { name: 'Transfer stock' })).toBeVisible()
      expect(stock).toHaveLength(1)
    })
  })
})
