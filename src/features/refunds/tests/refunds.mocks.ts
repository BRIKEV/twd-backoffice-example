import { twd } from 'twd-js'

import type { Order } from '@/features/orders/types'

import type { Refund } from '../types'

export const requestedRefund: Refund = {
  id: 21,
  orderId: 1010,
  customerName: 'Ada Lovelace',
  amount: 249,
  reason: 'Item arrived damaged',
  status: 'requested',
  requestedAt: '2026-03-02T18:00:00.000Z',
}

export const approvedRefund: Refund = {
  id: 22,
  orderId: 1011,
  customerName: 'Grace Hopper',
  amount: 59.9,
  reason: 'Wrong size ordered',
  status: 'approved',
  requestedAt: '2026-02-14T09:00:00.000Z',
}

export const rejectedRefund: Refund = {
  id: 23,
  orderId: 1012,
  customerName: 'Alan Turing',
  amount: 30,
  reason: 'Changed my mind',
  status: 'rejected',
  requestedAt: '2026-01-20T11:00:00.000Z',
  rejectionNote: 'Outside the 30-day return window.',
}

export const paidOrder: Order = {
  id: 1010,
  customerId: 1,
  customerName: 'Ada Lovelace',
  status: 'paid',
  createdAt: '2026-03-01T10:00:00.000Z',
  lines: [
    { product: 'Noise-cancelling headphones', quantity: 1, unitPrice: 249 },
    { product: 'Cable organiser', quantity: 2, unitPrice: 12.5 },
  ],
}

export const shippedOrder: Order = {
  id: 1011,
  customerId: 2,
  customerName: 'Grace Hopper',
  status: 'shipped',
  createdAt: '2026-02-10T10:00:00.000Z',
  lines: [{ product: 'Desk lamp', quantity: 1, unitPrice: 59.9 }],
}

/** The query the list sends for page 1 with no filter; tests append `&q=…` or `&status=…`. */
export const LIST_URL = '/api/refunds?_page=1&_limit=10&_sort=requestedAt&_order=desc'

export const mockRefunds = (
  refunds: Refund[],
  { url = '/api/refunds?_page=', total = refunds.length, status = 200 } = {},
) =>
  twd.mockRequest('getRefunds', {
    method: 'GET',
    url,
    response: status === 200 ? refunds : { message: 'Internal Server Error' },
    responseHeaders: { 'X-Total-Count': String(total) },
    status,
  })

export const mockRefund = (refund: Refund, status = 200) =>
  twd.mockRequest('getRefund', {
    method: 'GET',
    url: `/api/refunds/${refund.id}`,
    response: status === 200 ? refund : { message: 'Not found' },
    status,
  })

export const mockRefundableOrders = () =>
  twd.mockRequest('getRefundableOrders', {
    method: 'GET',
    url: '/api/orders?status=paid&status=shipped',
    response: [paidOrder, shippedOrder],
  })
