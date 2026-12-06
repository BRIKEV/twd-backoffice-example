import { twd } from 'twd-js'

import type { Invoice } from '@/features/invoices/types'

import type { Payment } from '../types'

export const cardPayment: Payment = {
  id: 1,
  invoiceId: 4,
  invoiceNumber: 'INV-2026-004',
  customerName: 'Ada Lovelace',
  amount: 261.5,
  method: 'card',
  status: 'completed',
  paidAt: '2026-03-02T15:00:00.000Z',
  reference: 'PAY-70037',
}

export const failedPayment: Payment = {
  id: 2,
  invoiceId: 5,
  invoiceNumber: 'INV-2026-005',
  customerName: 'Grace Hopper',
  amount: 595,
  method: 'paypal',
  status: 'failed',
  paidAt: '2026-02-14T09:30:00.000Z',
  reference: 'PAY-70111',
}

export const sentInvoice: Invoice = {
  id: 12,
  number: 'INV-2026-012',
  orderId: 1002,
  customerId: 2,
  customerName: 'Grace Hopper',
  status: 'sent',
  issueDate: '2026-02-14',
  dueDate: '2026-03-14',
  amount: 658,
}

export const overdueInvoice: Invoice = {
  id: 13,
  number: 'INV-2026-013',
  orderId: 1003,
  customerId: 1,
  customerName: 'Ada Lovelace',
  status: 'overdue',
  issueDate: '2026-01-20',
  dueDate: '2026-02-20',
  amount: 139.5,
}

/** The query the list sends for page 1 with no filter; tests append `&q=…`, `&method=…`, … */
export const LIST_URL = '/api/payments?_page=1&_limit=10&_sort=paidAt&_order=desc'

export const mockPayments = (
  payments: Payment[],
  { url = '/api/payments?_page=', total = payments.length, status = 200 } = {},
) =>
  twd.mockRequest('getPayments', {
    method: 'GET',
    url,
    response: status === 200 ? payments : { message: 'Internal Server Error' },
    responseHeaders: { 'X-Total-Count': String(total) },
    status,
  })

export const mockOpenInvoices = (invoices: Invoice[] = [sentInvoice, overdueInvoice]) =>
  twd.mockRequest('getOpenInvoices', {
    method: 'GET',
    url: '/api/invoices?status=sent&status=overdue',
    response: invoices,
  })
