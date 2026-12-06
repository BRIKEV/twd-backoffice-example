import { twd } from 'twd-js'

import type { StockItem, Warehouse } from '../types'

export const madrid: Warehouse = {
  id: 1,
  code: 'MAD-1',
  name: 'Madrid Central',
  city: 'Madrid',
  country: 'Spain',
  capacity: 5000,
}

export const barcelona: Warehouse = {
  id: 2,
  code: 'BCN-1',
  name: 'Barcelona Port',
  city: 'Barcelona',
  country: 'Spain',
  capacity: 3000,
}

export const lisbon: Warehouse = {
  id: 3,
  code: 'LIS-1',
  name: 'Lisbon Hub',
  city: 'Lisbon',
  country: 'Portugal',
  capacity: 2000,
}

const row = (
  id: number,
  warehouseId: number,
  productId: number,
  productName: string,
  quantity: number,
): StockItem => ({
  id,
  warehouseId,
  productId,
  productName,
  sku: `SKU-${100 + productId}`,
  quantity,
})

/** Madrid's stock, sorted by product name as the server returns it. */
export const madridStock: StockItem[] = [
  row(2, 1, 1, 'Standing desk', 34),
  row(1, 1, 5, 'Wireless mouse', 1200),
]

export const barcelonaStock: StockItem[] = [row(20, 2, 5, 'Wireless mouse', 300)]

/** Every row of every warehouse: Madrid holds 1,234 units, Barcelona 300, Lisbon none. */
export const allStock = [...madridStock, ...barcelonaStock]

export const STOCK_URL = '/api/stock?warehouseId=1&_sort=productName&_order=asc'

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
