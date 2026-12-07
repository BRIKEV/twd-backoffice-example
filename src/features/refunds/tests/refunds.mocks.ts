import { twd } from 'twd-js'

import type { Refund } from '../types'
import { paidOrder, shippedOrder } from './refunds.fixtures'

export * from './refunds.fixtures'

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
