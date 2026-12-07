import type { Page } from '@playwright/test'

import type { Product } from '../../src/features/products/types'
import type { Supplier } from '../../src/features/suppliers/types'
import { mockApi } from '../support/api'

export * from '../../src/features/suppliers/tests/suppliers.fixtures'

export const mockSuppliers = (
  page: Page,
  suppliers: Supplier[],
  { url = '/api/suppliers', total = suppliers.length, status = 200 } = {},
) =>
  mockApi(page, {
    method: 'GET',
    url,
    response: status === 200 ? suppliers : { message: 'Internal Server Error' },
    headers: { 'X-Total-Count': String(total) },
    status,
  })

export const mockSupplier = (page: Page, supplier: Supplier, status = 200) =>
  mockApi(page, {
    method: 'GET',
    url: `/api/suppliers/${supplier.id}`,
    response: status === 200 ? supplier : { message: 'Not found' },
    status,
  })

export const mockSupplierProducts = (page: Page, supplierId: number, products: Product[]) =>
  mockApi(page, {
    method: 'GET',
    url: `/api/products?supplierId=${supplierId}`,
    response: products,
  })
