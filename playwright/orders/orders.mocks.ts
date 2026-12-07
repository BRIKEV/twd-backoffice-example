import type { Page } from '@playwright/test'

import type { Order, OrderNote } from '../../src/features/orders/types'
import { customers } from '../../src/features/orders/tests/orders.fixtures'
import { mockApi } from '../support/api'

export * from '../../src/features/orders/tests/orders.fixtures'

export const mockOrders = (
  page: Page,
  orders: Order[],
  { url = '/api/orders', total = orders.length, status = 200 } = {},
) =>
  mockApi(page, {
    method: 'GET',
    url,
    response: status === 200 ? orders : { message: 'Internal Server Error' },
    headers: { 'X-Total-Count': String(total) },
    status,
  })

export const mockOrder = (page: Page, order: Order, status = 200) =>
  mockApi(page, {
    method: 'GET',
    url: `/api/orders/${order.id}`,
    response: status === 200 ? order : { message: 'Not found' },
    status,
  })

export const mockNotes = (page: Page, orderId: number, response: OrderNote[]) =>
  mockApi(page, { method: 'GET', url: `/api/orders/${orderId}/notes`, response })

export const mockCustomers = (page: Page) =>
  mockApi(page, { method: 'GET', url: '/api/customers', response: customers })
