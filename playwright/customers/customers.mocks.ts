import type { Page } from '@playwright/test'

import type { Customer } from '../../src/features/customers/types'
import type { Order } from '../../src/features/orders/types'
import { mockApi } from '../support/api'

export * from '../../src/features/customers/tests/customers.fixtures'

export const mockCustomers = (
  page: Page,
  customers: Customer[],
  { url = '/api/customers', total = customers.length, status = 200 } = {},
) =>
  mockApi(page, {
    method: 'GET',
    url,
    response: status === 200 ? customers : { message: 'Internal Server Error' },
    headers: { 'X-Total-Count': String(total) },
    status,
  })

export const mockCustomer = (page: Page, customer: Customer, status = 200) =>
  mockApi(page, {
    method: 'GET',
    url: `/api/customers/${customer.id}`,
    response: status === 200 ? customer : { message: 'Not found' },
    status,
  })

export const mockCustomerOrders = (page: Page, customerId: number, orders: Order[]) =>
  mockApi(page, {
    method: 'GET',
    url: `/api/orders?customerId=${customerId}&_sort=createdAt&_order=desc`,
    response: orders,
  })
