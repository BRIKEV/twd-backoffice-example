import type { ProductCategory } from './types'

export const PRODUCTS_PAGE_SIZE = 10

/** Below this many units a product is running low. */
export const LOW_STOCK = 10

export const categoryLabel: Record<ProductCategory, string> = {
  furniture: 'Furniture',
  electronics: 'Electronics',
  accessories: 'Accessories',
  office: 'Office',
}

export type StockLevel = 'out' | 'low' | 'in'

export const stockLevel = (stock: number): StockLevel =>
  stock === 0 ? 'out' : stock < LOW_STOCK ? 'low' : 'in'

export const stockLabel: Record<StockLevel, string> = {
  out: 'Out of stock',
  low: 'Low stock',
  in: 'In stock',
}

export const SKU_FORMAT = /^SKU-\d+$/
