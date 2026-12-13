import type { Product } from '@/features/products/types'
import { suppliers } from '@/features/products/tests/products.fixtures'

import { mockApi } from '../support/api'

export * from '@/features/products/tests/products.fixtures'

export const mockProducts = (
  products: Product[],
  { url = '/api/products', total = products.length, status = 200 } = {},
) =>
  mockApi({
    method: 'GET',
    url,
    response: status === 200 ? products : { message: 'Internal Server Error' },
    headers: { 'X-Total-Count': String(total) },
    status,
  })

export const mockProduct = (product: Product, status = 200) =>
  mockApi({
    method: 'GET',
    url: `/api/products/${product.id}`,
    response: status === 200 ? product : { message: 'Not found' },
    status,
  })

export const mockSuppliers = () =>
  mockApi({ method: 'GET', url: '/api/suppliers', response: suppliers })
