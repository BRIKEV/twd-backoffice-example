export const INVOICE_STATUSES = ['draft', 'sent', 'paid', 'overdue', 'void'] as const

export type InvoiceStatus = (typeof INVOICE_STATUSES)[number]

export type Invoice = {
  id: number
  number: string
  orderId: number
  customerId: number
  customerName: string
  status: InvoiceStatus
  issueDate: string
  dueDate: string
  amount: number
}

export type InvoicesFilter = {
  search: string
  status: InvoiceStatus | 'all'
  page: number
}
