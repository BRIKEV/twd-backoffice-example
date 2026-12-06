import { getPage, http } from '@/lib/http'
import { listQuery } from '@/lib/list-query'

import { LOW_STOCK, PRODUCTS_PAGE_SIZE } from './product-rules'
import type { Product, ProductInput, ProductsFilter } from './types'

export const productsApi = {
  list: ({ search, category, lowStock, page }: ProductsFilter, signal?: AbortSignal) =>
    getPage<Product>(
      `/products?${listQuery({
        page,
        limit: PRODUCTS_PAGE_SIZE,
        sort: 'name',
        order: 'asc',
        search,
        filters: { category, stock_lte: lowStock ? LOW_STOCK - 1 : undefined },
      })}`,
      signal,
    ),
  get: async (id: number, signal?: AbortSignal) =>
    (await http.get<Product>(`/products/${id}`, { signal })).data,
  create: async (input: ProductInput) => (await http.post<Product>('/products', input)).data,
  update: async (id: number, input: ProductInput) =>
    (await http.patch<Product>(`/products/${id}`, input)).data,
}
