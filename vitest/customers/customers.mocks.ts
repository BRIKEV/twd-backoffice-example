import type { Customer } from '@/features/customers/types'
import type { Order } from '@/features/orders/types'

import { mockApi } from '../support/api'

export * from '@/features/customers/tests/customers.fixtures'

export const mockCustomers = (
  customers: Customer[],
  { url = '/api/customers', total = customers.length, status = 200 } = {},
) =>
  mockApi({
    method: 'GET',
    url,
    response: status === 200 ? customers : { message: 'Internal Server Error' },
    headers: { 'X-Total-Count': String(total) },
    status,
  })

export const mockCustomer = (customer: Customer, status = 200) =>
  mockApi({
    method: 'GET',
    url: `/api/customers/${customer.id}`,
    response: status === 200 ? customer : { message: 'Not found' },
    status,
  })

export const mockCustomerOrders = (customerId: number, orders: Order[]) =>
  mockApi({
    method: 'GET',
    url: `/api/orders?customerId=${customerId}&_sort=createdAt&_order=desc`,
    response: orders,
  })
