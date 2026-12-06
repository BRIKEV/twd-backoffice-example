export const PRODUCT_CATEGORIES = ['furniture', 'electronics', 'accessories', 'office'] as const

export type ProductCategory = (typeof PRODUCT_CATEGORIES)[number]

export type Product = {
  id: number
  sku: string
  name: string
  category: ProductCategory
  price: number
  stock: number
  supplierId: number
  active: boolean
}

export type ProductInput = Omit<Product, 'id'>

export type ProductsFilter = {
  search: string
  category: ProductCategory | 'all'
  lowStock: boolean
  page: number
}
