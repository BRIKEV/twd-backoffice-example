import type { Page } from '@playwright/test'

import type { StockItem, Warehouse } from '../../src/features/warehouses/types'
import { STOCK_URL } from '../../src/features/warehouses/tests/warehouses.fixtures'
import { mockApi } from '../support/api'

export * from '../../src/features/warehouses/tests/warehouses.fixtures'

export const mockWarehouses = (page: Page, warehouses: Warehouse[], status = 200) =>
  mockApi(page, {
    method: 'GET',
    url: '/api/warehouses?_sort=name&_order=asc',
    response: status === 200 ? warehouses : { message: 'Internal Server Error' },
    status,
  })

/**
 * `/api/stock` also matches `/api/stock?warehouseId=1…`, and the newest mock wins: register it
 * before `mockStock` when a test needs both.
 */
export const mockAllStock = (page: Page, stock: StockItem[]) =>
  mockApi(page, { method: 'GET', url: '/api/stock', response: stock })

export const mockWarehouse = (page: Page, warehouse: Warehouse, status = 200) =>
  mockApi(page, {
    method: 'GET',
    url: `/api/warehouses/${warehouse.id}`,
    response: status === 200 ? warehouse : { message: 'Not found' },
    status,
  })

export const mockStock = (page: Page, stock: StockItem[]) =>
  mockApi(page, { method: 'GET', url: STOCK_URL, response: stock })
