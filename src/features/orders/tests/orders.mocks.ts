import { twd } from 'twd-js'

import type { Order, OrderNote } from '../types'
import { customers } from './orders.fixtures'

export * from './orders.fixtures'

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
