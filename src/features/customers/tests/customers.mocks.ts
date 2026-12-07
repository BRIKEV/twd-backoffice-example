import { twd } from 'twd-js'

import type { Order } from '@/features/orders/types'

import type { Customer } from '../types'

export * from './customers.fixtures'

export const mockCustomers = (
  customers: Customer[],
  { url = '/api/customers', total = customers.length, status = 200 } = {},
) =>
  twd.mockRequest('getCustomers', {
    method: 'GET',
    url,
    response: status === 200 ? customers : { message: 'Internal Server Error' },
    responseHeaders: { 'X-Total-Count': String(total) },
    status,
  })

export const mockCustomer = (customer: Customer, status = 200) =>
  twd.mockRequest('getCustomer', {
    method: 'GET',
    url: `/api/customers/${customer.id}`,
    response: status === 200 ? customer : { message: 'Not found' },
    status,
  })

export const mockCustomerOrders = (customerId: number, orders: Order[]) =>
  twd.mockRequest('getCustomerOrders', {
    method: 'GET',
    url: `/api/orders?customerId=${customerId}&_sort=createdAt&_order=desc`,
    response: orders,
  })
