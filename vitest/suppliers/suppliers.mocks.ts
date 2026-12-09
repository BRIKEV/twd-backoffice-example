import type { Product } from '@/features/products/types'
import type { Supplier } from '@/features/suppliers/types'

import { mockApi } from '../support/api'

export * from '@/features/suppliers/tests/suppliers.fixtures'

export const mockSuppliers = (
  suppliers: Supplier[],
  { url = '/api/suppliers', total = suppliers.length, status = 200 } = {},
) =>
  mockApi({
    method: 'GET',
    url,
    response: status === 200 ? suppliers : { message: 'Internal Server Error' },
    headers: { 'X-Total-Count': String(total) },
    status,
  })

export const mockSupplier = (supplier: Supplier, status = 200) =>
  mockApi({
    method: 'GET',
    url: `/api/suppliers/${supplier.id}`,
    response: status === 200 ? supplier : { message: 'Not found' },
    status,
  })

export const mockSupplierProducts = (supplierId: number, products: Product[]) =>
  mockApi({
    method: 'GET',
    url: `/api/products?supplierId=${supplierId}`,
    response: products,
  })
