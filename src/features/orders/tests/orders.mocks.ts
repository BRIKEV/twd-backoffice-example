import { twd } from 'twd-js'

import type { Customer } from '@/features/customers/types'

import type { Order, OrderNote } from '../types'

const customer = (id: number, name: string): Customer => ({
  id,
  name,
  email: `${name.toLowerCase().replace(' ', '.')}@example.com`,
  company: 'Example Ltd',
  phone: '+34 600 000 000',
  city: 'Madrid',
  country: 'Spain',
  status: 'active',
  createdAt: '2025-01-05T10:00:00.000Z',
})

export const customers: Customer[] = [customer(1, 'Ada Lovelace'), customer(2, 'Grace Hopper')]

export const draftOrder: Order = {
  id: 1001,
  customerId: 1,
  customerName: 'Ada Lovelace',
  status: 'draft',
  createdAt: '2026-03-02T09:00:00.000Z',
  lines: [
    { product: 'Standing desk', quantity: 1, unitPrice: 489 },
    { product: 'Wireless mouse', quantity: 2, unitPrice: 49.5 },
  ],
}

export const shippedOrder: Order = {
  id: 1002,
  customerId: 2,
  customerName: 'Grace Hopper',
  status: 'shipped',
  createdAt: '2026-02-14T16:30:00.000Z',
  lines: [{ product: 'Ergonomic chair', quantity: 2, unitPrice: 329 }],
}

export const pendingOrder: Order = {
  id: 1003,
  customerId: 2,
  customerName: 'Grace Hopper',
  status: 'pending',
  createdAt: '2026-01-20T11:15:00.000Z',
  lines: [{ product: 'Webcam 4K', quantity: 1, unitPrice: 139 }],
}

export const notes: OrderNote[] = [
  {
    id: 1,
    orderId: 1001,
    author: 'Sofia',
    body: 'Customer asked for delivery before Friday.',
    createdAt: '2026-03-02T10:00:00.000Z',
  },
]

/** The query the list sends for page 1 with no filter; tests append `&q=…` or `&status=…`. */
export const LIST_URL = '/api/orders?_page=1&_limit=10&_sort=createdAt&_order=desc'

export const mockOrders = (
  orders: Order[],
  { url = '/api/orders', total = orders.length, status = 200 } = {},
) =>
  twd.mockRequest('getOrders', {
    method: 'GET',
    url,
    response: status === 200 ? orders : { message: 'Internal Server Error' },
    responseHeaders: { 'X-Total-Count': String(total) },
    status,
  })

export const mockOrder = (order: Order, status = 200) =>
  twd.mockRequest('getOrder', {
    method: 'GET',
    url: `/api/orders/${order.id}`,
    response: status === 200 ? order : { message: 'Not found' },
    status,
  })

export const mockNotes = (orderId: number, response: OrderNote[]) =>
  twd.mockRequest('getNotes', {
    method: 'GET',
    url: `/api/orders/${orderId}/notes`,
    response,
  })

export const mockCustomers = () =>
  twd.mockRequest('getCustomers', { method: 'GET', url: '/api/customers', response: customers })
