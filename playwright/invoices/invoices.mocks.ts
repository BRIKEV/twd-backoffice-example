import type { Page } from '@playwright/test'

import type { Invoice } from '../../src/features/invoices/types'
import { UNPAID_URL } from '../../src/features/invoices/tests/invoices.fixtures'
import type { Payment } from '../../src/features/payments/types'
import { mockApi } from '../support/api'

export * from '../../src/features/invoices/tests/invoices.fixtures'

/**
 * TWD's default `/api/invoices?_page=` matches any page, because TWD accepts any character after a
 * match inside the query string. `mockApi` needs a boundary after the URL, so the default here is
 * page 1, which is the only page the tests load without an explicit URL.
 */
export const mockInvoices = (
  page: Page,
  invoices: Invoice[],
  { url = '/api/invoices?_page=1', total = invoices.length, status = 200 } = {},
) =>
  mockApi(page, {
    method: 'GET',
    url,
    response: status === 200 ? invoices : { message: 'Internal Server Error' },
    headers: { 'X-Total-Count': String(total) },
    status,
  })

export const mockUnpaid = (page: Page, invoices: Invoice[]) =>
  mockApi(page, { method: 'GET', url: UNPAID_URL, response: invoices })

export const mockInvoice = (page: Page, invoice: Invoice, status = 200) =>
  mockApi(page, {
    method: 'GET',
    url: `/api/invoices/${invoice.id}`,
    response: status === 200 ? invoice : { message: 'Not found' },
    status,
  })

export const mockInvoicePayments = (page: Page, invoiceId: number, response: Payment[]) =>
  mockApi(page, { method: 'GET', url: `/api/payments?invoiceId=${invoiceId}`, response })
