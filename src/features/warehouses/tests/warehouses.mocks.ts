import { twd } from 'twd-js'

import type { StockItem, Warehouse } from '../types'
import { STOCK_URL } from './warehouses.fixtures'

export * from './warehouses.fixtures'

export const mockWarehouses = (warehouses: Warehouse[], status = 200) =>
  twd.mockRequest('getWarehouses', {
    method: 'GET',
    url: '/api/warehouses?_sort=name&_order=asc',
    response: status === 200 ? warehouses : { message: 'Internal Server Error' },
    status,
  })

export const mockAllStock = (stock: StockItem[]) =>
  twd.mockRequest('getAllStock', { method: 'GET', url: '/api/stock', response: stock })

export const mockWarehouse = (warehouse: Warehouse, status = 200) =>
  twd.mockRequest('getWarehouse', {
    method: 'GET',
    url: `/api/warehouses/${warehouse.id}`,
    response: status === 200 ? warehouse : { message: 'Not found' },
    status,
  })

export const mockStock = (stock: StockItem[]) =>
  twd.mockRequest('getStock', { method: 'GET', url: STOCK_URL, response: stock })
