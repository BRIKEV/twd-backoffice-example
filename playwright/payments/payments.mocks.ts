import type { Page } from '@playwright/test'

import type { Invoice } from '../../src/features/invoices/types'
import { overdueInvoice, sentInvoice } from '../../src/features/payments/tests/payments.fixtures'
import type { Payment } from '../../src/features/payments/types'
import { mockApi } from '../support/api'

export * from '../../src/features/payments/tests/payments.fixtures'

/**
 * TWD's default `/api/payments?_page=` matches any page, because TWD accepts any character after a
 * match inside the query string. `mockApi` needs a boundary after the URL, so the default here is
 * page 1, which is the only page the tests load without an explicit URL.
 */
export const mockPayments = (
  page: Page,
  payments: Payment[],
  { url = '/api/payments?_page=1', total = payments.length, status = 200 } = {},
) =>
  mockApi(page, {
    method: 'GET',
    url,
    response: status === 200 ? payments : { message: 'Internal Server Error' },
    headers: { 'X-Total-Count': String(total) },
    status,
  })

export const mockOpenInvoices = (page: Page, invoices: Invoice[] = [sentInvoice, overdueInvoice]) =>
  mockApi(page, {
    method: 'GET',
    url: '/api/invoices?status=sent&status=overdue',
    response: invoices,
  })
