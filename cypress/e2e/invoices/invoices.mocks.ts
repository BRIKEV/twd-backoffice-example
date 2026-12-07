import type { Invoice } from '../../../src/features/invoices/types'
import { UNPAID_URL } from '../../../src/features/invoices/tests/invoices.fixtures'
import type { Payment } from '../../../src/features/payments/types'
import { mockApi } from '../../support/api'

export * from '../../../src/features/invoices/tests/invoices.fixtures'

/**
 * TWD's default `/api/invoices?_page=` matches any page, because TWD accepts any character after a
 * match inside the query string. `mockApi` needs a boundary after the URL, so the default here is
 * page 1, which is the only page the tests load without an explicit URL.
 */
export const mockInvoices = (
  invoices: Invoice[],
  { url = '/api/invoices?_page=1', total = invoices.length, status = 200 } = {},
) =>
  mockApi('getInvoices', {
    method: 'GET',
    url,
    response: status === 200 ? invoices : { message: 'Internal Server Error' },
    headers: { 'X-Total-Count': String(total) },
    status,
  })

export const mockUnpaid = (invoices: Invoice[]) =>
  mockApi('getUnpaid', { method: 'GET', url: UNPAID_URL, response: invoices })

export const mockInvoice = (invoice: Invoice, status = 200) =>
  mockApi('getInvoice', {
    method: 'GET',
    url: `/api/invoices/${invoice.id}`,
    response: status === 200 ? invoice : { message: 'Not found' },
    status,
  })

export const mockInvoicePayments = (invoiceId: number, response: Payment[]) =>
  mockApi('getInvoicePayments', {
    method: 'GET',
    url: `/api/payments?invoiceId=${invoiceId}`,
    response,
  })
