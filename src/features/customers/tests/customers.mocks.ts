import { twd } from 'twd-js'

import type { Order } from '@/features/orders/types'

import type { Customer } from '../types'

export const ada: Customer = {
  id: 1,
  name: 'Ada Lovelace',
  email: 'ada.lovelace@example.com',
  company: 'Analytical Engines Ltd',
  phone: '+34 600 100 200',
  city: 'Madrid',
  country: 'Spain',
  status: 'active',
  createdAt: '2025-01-05T10:00:00.000Z',
}

export const alan: Customer = {
  id: 3,
  name: 'Alan Turing',
  email: 'alan.turing@example.com',
  company: 'Bletchley Computing',
  phone: '+44 700 900 100',
  city: 'London',
  country: 'United Kingdom',
  status: 'inactive',
  createdAt: '2025-03-10T10:00:00.000Z',
}

export const adaOrders: Order[] = [
  {
    id: 1003,
    customerId: 1,
    customerName: 'Ada Lovelace',
    status: 'paid',
    createdAt: '2026-01-02T12:00:00.000Z',
    lines: [{ product: 'Standing desk', quantity: 1, unitPrice: 489 }],
  },
  {
    id: 1007,
    customerId: 1,
    customerName: 'Ada Lovelace',
    status: 'draft',
    createdAt: '2025-12-20T08:30:00.000Z',
    lines: [{ product: 'Wireless mouse', quantity: 2, unitPrice: 49.5 }],
  },
]

/** The query the list sends for page 1 with no filter; tests append `&q=…` or `&status=…`. */
export const LIST_URL = '/api/customers?_page=1&_limit=10&_sort=name&_order=asc'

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
