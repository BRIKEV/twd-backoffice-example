import type { StockItem, Transfer, Warehouse } from '../types'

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

/** The transfer the API answers with after moving `quantity` units of `source` to a warehouse. */
export const transferOf = (
  source: StockItem,
  toWarehouseId: number,
  quantity: number,
): Transfer => ({
  id: 1,
  productId: source.productId,
  productName: source.productName,
  fromWarehouseId: source.warehouseId,
  toWarehouseId,
  quantity,
  createdAt: '2026-12-01T10:00:00.000Z',
})
