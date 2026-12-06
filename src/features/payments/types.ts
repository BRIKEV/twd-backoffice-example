export const PAYMENT_METHODS = ['card', 'bank_transfer', 'paypal'] as const

export type PaymentMethod = (typeof PAYMENT_METHODS)[number]

export const PAYMENT_STATUSES = ['completed', 'failed', 'pending'] as const

export type PaymentStatus = (typeof PAYMENT_STATUSES)[number]

export type Payment = {
  id: number
  invoiceId: number
  invoiceNumber: string
  customerName: string
  amount: number
  method: PaymentMethod
  status: PaymentStatus
  paidAt: string
  reference: string
}

/** What the user chooses when recording a payment; the rest comes from the invoice. */
export type PaymentInput = Pick<
  Payment,
  'invoiceId' | 'invoiceNumber' | 'customerName' | 'amount' | 'method'
>

export type PaymentsFilter = {
  search: string
  method: PaymentMethod | 'all'
  status: PaymentStatus | 'all'
  page: number
}
