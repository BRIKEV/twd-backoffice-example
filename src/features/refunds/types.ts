export const REFUND_STATUSES = ['requested', 'approved', 'rejected', 'refunded'] as const

export type RefundStatus = (typeof REFUND_STATUSES)[number]

export type Refund = {
  id: number
  orderId: number
  customerName: string
  amount: number
  reason: string
  status: RefundStatus
  requestedAt: string
  rejectionNote?: string
}

export type RefundInput = Pick<Refund, 'orderId' | 'customerName' | 'amount' | 'reason'>

export type RefundsFilter = {
  search: string
  status: RefundStatus | 'all'
  page: number
}
