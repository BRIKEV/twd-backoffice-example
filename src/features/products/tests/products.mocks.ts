import { twd } from 'twd-js'

import type { Product } from '../types'
import { suppliers } from './products.fixtures'

export * from './products.fixtures'

export const mockProducts = (
  products: Product[],
  { url = '/api/products', total = products.length, status = 200 } = {},
) =>
  twd.mockRequest('getProducts', {
    method: 'GET',
    url,
    response: status === 200 ? products : { message: 'Internal Server Error' },
    responseHeaders: { 'X-Total-Count': String(total) },
    status,
  })

export const mockProduct = (product: Product, status = 200) =>
  twd.mockRequest('getProduct', {
    method: 'GET',
    url: `/api/products/${product.id}`,
    response: status === 200 ? product : { message: 'Not found' },
    status,
  })

export const mockSuppliers = () =>
  twd.mockRequest('getSuppliers', { method: 'GET', url: '/api/suppliers', response: suppliers })
