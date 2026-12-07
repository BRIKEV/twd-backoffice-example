import type { Order, OrderNote } from '../../../src/features/orders/types'
import { customers } from '../../../src/features/orders/tests/orders.fixtures'
import { mockApi } from '../../support/api'

export * from '../../../src/features/orders/tests/orders.fixtures'

export const mockOrders = (
  orders: Order[],
  { url = '/api/orders', total = orders.length, status = 200 } = {},
) =>
  mockApi('getOrders', {
    method: 'GET',
    url,
    response: status === 200 ? orders : { message: 'Internal Server Error' },
    headers: { 'X-Total-Count': String(total) },
    status,
  })

export const mockOrder = (order: Order, status = 200) =>
  mockApi('getOrder', {
    method: 'GET',
    url: `/api/orders/${order.id}`,
    response: status === 200 ? order : { message: 'Not found' },
    status,
  })

export const mockNotes = (orderId: number, response: OrderNote[]) =>
  mockApi('getNotes', { method: 'GET', url: `/api/orders/${orderId}/notes`, response })

export const mockCustomers = () =>
  mockApi('getCustomers', { method: 'GET', url: '/api/customers', response: customers })
