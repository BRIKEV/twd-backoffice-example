import { twd } from 'twd-js'

import type { Payment } from '@/features/payments/types'

import type { Invoice } from '../types'

export const draftInvoice: Invoice = {
  id: 1,
  number: 'INV-2026-001',
  orderId: 1001,
  customerId: 1,
  customerName: 'Ada Lovelace',
  status: 'draft',
  issueDate: '2026-03-02',
  dueDate: '2026-04-02',
  amount: 588,
}

export const sentInvoice: Invoice = {
  id: 2,
  number: 'INV-2026-002',
  orderId: 1002,
  customerId: 2,
  customerName: 'Grace Hopper',
  status: 'sent',
  issueDate: '2026-02-14',
  dueDate: '2026-03-14',
  amount: 658,
}

export const overdueInvoice: Invoice = {
  id: 3,
  number: 'INV-2026-003',
  orderId: 1003,
  customerId: 2,
  customerName: 'Grace Hopper',
  status: 'overdue',
  issueDate: '2026-01-20',
  dueDate: '2026-02-20',
  amount: 139.5,
}

export const paidInvoice: Invoice = {
  id: 4,
  number: 'INV-2026-004',
  orderId: 1004,
  customerId: 1,
  customerName: 'Ada Lovelace',
  status: 'paid',
  issueDate: '2026-01-10',
  dueDate: '2026-02-10',
  amount: 99,
}

export const payment: Payment = {
  id: 7,
  invoiceId: 4,
  invoiceNumber: 'INV-2026-004',
  customerName: 'Ada Lovelace',
  amount: 99,
  method: 'card',
  status: 'completed',
  paidAt: '2026-01-12T10:00:00.000Z',
  reference: 'PAY-70001',
}

/** The query the list sends for page 1 with no filter; tests append `&q=…` or `&status=…`. */
export const LIST_URL = '/api/invoices?_page=1&_limit=10&_sort=issueDate&_order=desc'

export const UNPAID_URL = '/api/invoices?status=sent&status=overdue'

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
