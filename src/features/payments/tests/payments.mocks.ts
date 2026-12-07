import { twd } from 'twd-js'

import type { Invoice } from '@/features/invoices/types'

import type { Payment } from '../types'
import { overdueInvoice, sentInvoice } from './payments.fixtures'

export * from './payments.fixtures'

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
