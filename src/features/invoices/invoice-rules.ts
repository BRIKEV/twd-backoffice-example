import type { Invoice, InvoiceStatus } from './types'

export const INVOICES_PAGE_SIZE = 10

export const statusLabel: Record<InvoiceStatus, string> = {
  draft: 'Draft',
  sent: 'Sent',
  paid: 'Paid',
  overdue: 'Overdue',
  void: 'Void',
}

/** Sent and overdue invoices are the ones still waiting for money. */
export const isUnpaid = (invoice: Pick<Invoice, 'status'>) =>
  invoice.status === 'sent' || invoice.status === 'overdue'

export const outstandingAmount = (invoices: Pick<Invoice, 'status' | 'amount'>[]) =>
  invoices.filter(isUnpaid).reduce((sum, invoice) => sum + invoice.amount, 0)

export const overdueCount = (invoices: Pick<Invoice, 'status'>[]) =>
  invoices.filter((invoice) => invoice.status === 'overdue').length

export const canSend = (invoice: Pick<Invoice, 'status'>) => invoice.status === 'draft'

export const canRecordPayment = isUnpaid

export const canVoid = (invoice: Pick<Invoice, 'status'>) =>
  invoice.status !== 'paid' && invoice.status !== 'void'
