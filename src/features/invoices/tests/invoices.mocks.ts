import { twd } from 'twd-js'

import type { Payment } from '@/features/payments/types'

import type { Invoice } from '../types'
import { UNPAID_URL } from './invoices.fixtures'

export * from './invoices.fixtures'

export const mockInvoices = (
  invoices: Invoice[],
  { url = '/api/invoices?_page=', total = invoices.length, status = 200 } = {},
) =>
  twd.mockRequest('getInvoices', {
    method: 'GET',
    url,
    response: status === 200 ? invoices : { message: 'Internal Server Error' },
    responseHeaders: { 'X-Total-Count': String(total) },
    status,
  })

export const mockUnpaid = (invoices: Invoice[]) =>
  twd.mockRequest('getUnpaid', { method: 'GET', url: UNPAID_URL, response: invoices })

export const mockInvoice = (invoice: Invoice, status = 200) =>
  twd.mockRequest('getInvoice', {
    method: 'GET',
    url: `/api/invoices/${invoice.id}`,
    response: status === 200 ? invoice : { message: 'Not found' },
    status,
  })

export const mockInvoicePayments = (invoiceId: number, response: Payment[]) =>
  twd.mockRequest('getInvoicePayments', {
    method: 'GET',
    url: `/api/payments?invoiceId=${invoiceId}`,
    response,
  })
