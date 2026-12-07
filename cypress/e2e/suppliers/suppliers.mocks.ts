import type { Product } from '../../../src/features/products/types'
import type { Supplier } from '../../../src/features/suppliers/types'
import { mockApi } from '../../support/api'

export * from '../../../src/features/suppliers/tests/suppliers.fixtures'

export const mockSuppliers = (
  suppliers: Supplier[],
  { url = '/api/suppliers', total = suppliers.length, status = 200 } = {},
) =>
  mockApi('getSuppliers', {
    method: 'GET',
    url,
    response: status === 200 ? suppliers : { message: 'Internal Server Error' },
    headers: { 'X-Total-Count': String(total) },
    status,
  })

export const mockSupplier = (supplier: Supplier, status = 200) =>
  mockApi('getSupplier', {
    method: 'GET',
    url: `/api/suppliers/${supplier.id}`,
    response: status === 200 ? supplier : { message: 'Not found' },
    status,
  })

export const mockSupplierProducts = (supplierId: number, products: Product[]) =>
  mockApi('getSupplierProducts', {
    method: 'GET',
    url: `/api/products?supplierId=${supplierId}`,
    response: products,
  })
