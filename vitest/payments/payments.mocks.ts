import type { Invoice } from '@/features/invoices/types'
import { overdueInvoice, sentInvoice } from '@/features/payments/tests/payments.fixtures'
import type { Payment } from '@/features/payments/types'

import { mockApi } from '../support/api'

export * from '@/features/payments/tests/payments.fixtures'

/**
 * TWD's default `/api/payments?_page=` matches any page, because TWD accepts any character after a
 * match inside the query string. `mockApi` needs a boundary after the URL, so the default here is
 * page 1, which is the only page the tests load without an explicit URL.
 */
export const mockPayments = (
  payments: Payment[],
  { url = '/api/payments?_page=1', total = payments.length, status = 200 } = {},
) =>
  mockApi({
    method: 'GET',
    url,
    response: status === 200 ? payments : { message: 'Internal Server Error' },
    headers: { 'X-Total-Count': String(total) },
    status,
  })

export const mockOpenInvoices = (invoices: Invoice[] = [sentInvoice, overdueInvoice]) =>
  mockApi({
    method: 'GET',
    url: '/api/invoices?status=sent&status=overdue',
    response: invoices,
  })
