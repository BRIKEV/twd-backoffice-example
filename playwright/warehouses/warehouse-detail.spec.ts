import { type Page } from '@playwright/test'

import { expect, test } from '../support/test'

import type { StockItem } from '../../src/features/warehouses/types'
import { mockApi } from '../support/api'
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

const openMadrid = async (page: Page) => {
  await mockWarehouse(page, madrid)
  const stock = await mockStock(page, madridStock)
  await page.goto('/warehouses/1')
  await expect(page.getByRole('row', { name: /Standing desk/ })).toBeVisible()
  return stock
}

const openTransfer = async (page: Page) => {
  const warehouses = await mockWarehouses(page, [barcelona, lisbon, madrid])
  await page.getByRole('button', { name: 'Transfer stock' }).click()
  await expect.poll(() => warehouses.length).toBeGreaterThan(0)
  return page.getByRole('dialog', { name: 'Transfer stock' })
}

const choose = async (page: Page, field: string, option: string) => {
  await page.getByRole('combobox', { name: field }).click()
  await page.getByRole('option', { name: option }).click()
}

/** The transfer, and taking the units out of `source`, the stock row it leaves from. */
const mockTransferWrites = async (
  page: Page,
  source: StockItem,
  toWarehouseId: number,
  quantity: number,
) => ({
  transfer: await mockApi(page, {
    method: 'POST',
    url: '/api/transfers',
    response: transferOf(source, toWarehouseId, quantity),
    status: 201,
  }),
  source: await mockApi(page, {
    method: 'PATCH',
    url: `/api/stock/${source.id}`,
    response: { ...source, quantity: source.quantity - quantity },
  }),
})

test.describe('Warehouses', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, users.admin)
  })

  test.describe('Detail', () => {
    test('should list the stock of the warehouse and filter it by product', async ({ page }) => {
      const stock = await openMadrid(page)

      await expect(page.getByRole('heading', { name: 'Madrid Central', level: 1 })).toBeVisible()
      await expect(page.getByText('MAD-1 · Madrid, Spain')).toBeVisible()
      const mouse = page.getByRole('row', { name: /Wireless mouse/ })
      await expect(mouse).toContainText('SKU-105')
      await expect(mouse).toContainText('1,200')
      await expect(page.getByRole('row', { name: /Standing desk/ })).toBeVisible()

      const filter = page.getByLabel('Filter products')
      await filter.pressSequentially('MOUSE')
      await expect(page.getByRole('row', { name: /Standing desk/ })).toHaveCount(0)
      await expect(page.getByRole('row', { name: /Wireless mouse/ })).toBeVisible()

      await filter.pressSequentially('pad')
      await expect(page.getByText('No products match the filter')).toBeVisible()
      expect(stock).toHaveLength(1)
    })

    test('should say when the warehouse holds no stock', async ({ page }) => {
      await mockWarehouse(page, lisbon)
      await mockApi(page, {
        method: 'GET',
        url: '/api/stock?warehouseId=3&_sort=productName&_order=asc',
        response: [],
      })
      await page.goto('/warehouses/3')

      await expect(page.getByText('No stock in this warehouse')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Transfer stock' })).toBeDisabled()
    })

    test('should say the warehouse does not exist when the server answers 404', async ({
      page,
    }) => {
      await mockWarehouse(page, madrid, 404)
      await mockStock(page, [])
      await page.goto('/warehouses/1')

      await expect(page.getByRole('heading', { name: 'Warehouse not found' })).toBeVisible()
      await expect(page.getByRole('link', { name: 'Back to warehouses' })).toBeVisible()
    })
  })

  test.describe('Transferring stock', () => {
    test('should move units into the stock the destination already has', async ({ page }) => {
      await openMadrid(page)
      const dialog = await openTransfer(page)
      await expect(dialog).toContainText('Move units from Madrid Central to another warehouse.')

      const writes = await mockTransferWrites(page, madridStock[1]!, 2, 5)
      const findDestination = await mockApi(page, {
        method: 'GET',
        url: '/api/stock?warehouseId=2&productId=5',
        response: barcelonaStock,
      })
      const increaseDestination = await mockApi(page, {
        method: 'PATCH',
        url: '/api/stock/20',
        response: { ...barcelonaStock[0], quantity: 305 },
      })
      const stock = await mockStock(page, [madridStock[0]!, { ...madridStock[1]!, quantity: 1195 }])

      await choose(page, 'Product', 'Wireless mouse')
      await expect(dialog.getByText('1,200 available')).toBeVisible()
      // The source is not a destination.
      await page.getByRole('combobox', { name: 'Destination' }).click()
      await expect(page.getByRole('option', { name: 'Barcelona Port' })).toBeVisible()
      await expect(page.getByRole('option', { name: 'Madrid Central' })).toHaveCount(0)
      await page.getByRole('option', { name: 'Barcelona Port' }).click()
      await dialog.getByLabel('Quantity').fill('5')
      await dialog.getByRole('button', { name: 'Transfer', exact: true }).click()

      await expect.poll(() => writes.transfer.length).toBe(1)
      const transfer = writes.transfer[0].postDataJSON()
      expect(transfer).toMatchObject({
        productId: 5,
        productName: 'Wireless mouse',
        fromWarehouseId: 1,
        toWarehouseId: 2,
        quantity: 5,
      })
      expect(typeof transfer.createdAt).toBe('string')
      await expect.poll(() => writes.source.length).toBe(1)
      expect(writes.source[0].postDataJSON()).toEqual({ quantity: 1195 })
      await expect.poll(() => findDestination.length).toBe(1)
      await expect.poll(() => increaseDestination.length).toBe(1)
      expect(increaseDestination[0].postDataJSON()).toEqual({ quantity: 305 })
      await expect.poll(() => stock.length).toBe(1)

      await expect(page.getByText('Moved 5 × Wireless mouse')).toBeVisible()
      await expect(page.getByRole('dialog')).toHaveCount(0)
      await expect(page.getByRole('row', { name: /Wireless mouse/ })).toContainText('1,195')
    })

    test('should create the stock row when the destination does not have the product', async ({
      page,
    }) => {
      await openMadrid(page)
      const dialog = await openTransfer(page)

      const writes = await mockTransferWrites(page, madridStock[0]!, 3, 10)
      const findDestination = await mockApi(page, {
        method: 'GET',
        url: '/api/stock?warehouseId=3&productId=1',
        response: [],
      })
      const createDestination = await mockApi(page, {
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
      const stock = await mockStock(page, [{ ...madridStock[0]!, quantity: 24 }, madridStock[1]!])

      await choose(page, 'Product', 'Standing desk')
      await choose(page, 'Destination', 'Lisbon Hub')
      await dialog.getByLabel('Quantity').fill('10')
      await dialog.getByRole('button', { name: 'Transfer', exact: true }).click()

      await expect.poll(() => writes.transfer.length).toBe(1)
      await expect.poll(() => writes.source.length).toBe(1)
      expect(writes.source[0].postDataJSON()).toEqual({ quantity: 24 })
      await expect.poll(() => findDestination.length).toBe(1)
      await expect.poll(() => createDestination.length).toBe(1)
      expect(createDestination[0].postDataJSON()).toEqual({
        warehouseId: 3,
        productId: 1,
        productName: 'Standing desk',
        sku: 'SKU-101',
        quantity: 10,
      })
      await expect.poll(() => stock.length).toBe(1)
      await expect(page.getByRole('row', { name: /Standing desk/ })).toContainText('24')
    })

    test('should not send anything while the transfer is invalid', async ({ page }) => {
      await openMadrid(page)
      const dialog = await openTransfer(page)
      const writes = await mockTransferWrites(page, madridStock[0]!, 2, 35)

      await dialog.getByLabel('Quantity').fill('0')
      await dialog.getByRole('button', { name: 'Transfer', exact: true }).click()
      await expect(dialog.getByText('Choose a product')).toBeVisible()
      await expect(dialog.getByText('Choose a destination')).toBeVisible()
      await expect(dialog.getByText('At least 1')).toBeVisible()

      await choose(page, 'Product', 'Standing desk')
      await choose(page, 'Destination', 'Barcelona Port')
      await dialog.getByLabel('Quantity').fill('35')
      await dialog.getByRole('button', { name: 'Transfer', exact: true }).click()
      await expect(dialog.getByText('Only 34 available')).toBeVisible()
      expect(writes.transfer).toHaveLength(0)
      expect(writes.source).toHaveLength(0)
    })

    test('should keep the dialog open and tell the user when the transfer fails', async ({
      page,
    }) => {
      const stock = await openMadrid(page)
      const dialog = await openTransfer(page)
      const transfer = await mockApi(page, {
        method: 'POST',
        url: '/api/transfers',
        response: { message: 'boom' },
        status: 500,
      })

      await choose(page, 'Product', 'Standing desk')
      await choose(page, 'Destination', 'Barcelona Port')
      await dialog.getByLabel('Quantity').fill('2')
      await dialog.getByRole('button', { name: 'Transfer', exact: true }).click()
      await expect.poll(() => transfer.length).toBe(1)

      await expect(page.getByText('Could not transfer the stock')).toBeVisible()
      await expect(dialog).toBeVisible()
      expect(stock).toHaveLength(1)
    })
  })
})
