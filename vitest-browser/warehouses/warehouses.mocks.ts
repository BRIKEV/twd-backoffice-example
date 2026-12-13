import type { StockItem, Warehouse } from '@/features/warehouses/types'
import { STOCK_URL } from '@/features/warehouses/tests/warehouses.fixtures'

import { mockApi } from '../support/api'

export * from '@/features/warehouses/tests/warehouses.fixtures'

export const mockWarehouses = (warehouses: Warehouse[], status = 200) =>
  mockApi({
    method: 'GET',
    url: '/api/warehouses?_sort=name&_order=asc',
    response: status === 200 ? warehouses : { message: 'Internal Server Error' },
    status,
  })

/**
 * `/api/stock` also matches `/api/stock?warehouseId=1…`, and the newest mock wins: register it
 * before `mockStock` when a test needs both.
 */
export const mockAllStock = (stock: StockItem[]) =>
  mockApi({ method: 'GET', url: '/api/stock', response: stock })

export const mockWarehouse = (warehouse: Warehouse, status = 200) =>
  mockApi({
    method: 'GET',
    url: `/api/warehouses/${warehouse.id}`,
    response: status === 200 ? warehouse : { message: 'Not found' },
    status,
  })

export const mockStock = (stock: StockItem[]) =>
  mockApi({ method: 'GET', url: STOCK_URL, response: stock })
