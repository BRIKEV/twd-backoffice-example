import type { Page } from '@playwright/test'

import type { Product } from '../../src/features/products/types'
import { suppliers } from '../../src/features/products/tests/products.fixtures'
import { mockApi } from '../support/api'

export * from '../../src/features/products/tests/products.fixtures'

export const mockProducts = (
  page: Page,
  products: Product[],
  { url = '/api/products', total = products.length, status = 200 } = {},
) =>
  mockApi(page, {
    method: 'GET',
    url,
    response: status === 200 ? products : { message: 'Internal Server Error' },
    headers: { 'X-Total-Count': String(total) },
    status,
  })

export const mockProduct = (page: Page, product: Product, status = 200) =>
  mockApi(page, {
    method: 'GET',
    url: `/api/products/${product.id}`,
    response: status === 200 ? product : { message: 'Not found' },
    status,
  })

export const mockSuppliers = (page: Page) =>
  mockApi(page, { method: 'GET', url: '/api/suppliers', response: suppliers })
