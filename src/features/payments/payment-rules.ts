import type { PaymentMethod, PaymentStatus } from './types'

export const PAYMENTS_PAGE_SIZE = 10

export const methodLabel: Record<PaymentMethod, string> = {
  card: 'Card',
  bank_transfer: 'Bank transfer',
  paypal: 'PayPal',
}

export const statusLabel: Record<PaymentStatus, string> = {
  completed: 'Completed',
  failed: 'Failed',
  pending: 'Pending',
}

/** A reference the customer can quote, e.g. PAY-48213. */
export const newReference = () => `PAY-${Math.floor(10000 + Math.random() * 90000)}`
