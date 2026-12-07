import type { Page } from '@playwright/test'

import { paidOrder, shippedOrder } from '../../src/features/refunds/tests/refunds.fixtures'
import type { Refund } from '../../src/features/refunds/types'
import { mockApi } from '../support/api'

export * from '../../src/features/refunds/tests/refunds.fixtures'

/**
 * TWD's default `/api/refunds?_page=` matches any page, because TWD accepts any character after a
 * match inside the query string. `mockApi` needs a boundary after the URL, so the default here is
 * page 1, which is the only page the tests load without an explicit URL.
 */
export const mockRefunds = (
  page: Page,
  refunds: Refund[],
  { url = '/api/refunds?_page=1', total = refunds.length, status = 200 } = {},
) =>
  mockApi(page, {
    method: 'GET',
    url,
    response: status === 200 ? refunds : { message: 'Internal Server Error' },
    headers: { 'X-Total-Count': String(total) },
    status,
  })

export const mockRefund = (page: Page, refund: Refund, status = 200) =>
  mockApi(page, {
    method: 'GET',
    url: `/api/refunds/${refund.id}`,
    response: status === 200 ? refund : { message: 'Not found' },
    status,
  })

export const mockRefundableOrders = (page: Page) =>
  mockApi(page, {
    method: 'GET',
    url: '/api/orders?status=paid&status=shipped',
    response: [paidOrder, shippedOrder],
  })
