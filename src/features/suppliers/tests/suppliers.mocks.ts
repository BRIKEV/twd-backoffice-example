import { twd } from 'twd-js'

import type { Product } from '@/features/products/types'

import type { Supplier } from '../types'

export * from './suppliers.fixtures'

export const mockSuppliers = (
  suppliers: Supplier[],
  { url = '/api/suppliers', total = suppliers.length, status = 200 } = {},
) =>
  twd.mockRequest('getSuppliers', {
    method: 'GET',
    url,
    response: status === 200 ? suppliers : { message: 'Internal Server Error' },
    responseHeaders: { 'X-Total-Count': String(total) },
    status,
  })

export const mockSupplier = (supplier: Supplier, status = 200) =>
  twd.mockRequest('getSupplier', {
    method: 'GET',
    url: `/api/suppliers/${supplier.id}`,
    response: status === 200 ? supplier : { message: 'Not found' },
    status,
  })

export const mockSupplierProducts = (supplierId: number, products: Product[]) =>
  twd.mockRequest('getSupplierProducts', {
    method: 'GET',
    url: `/api/products?supplierId=${supplierId}`,
    response: products,
  })
