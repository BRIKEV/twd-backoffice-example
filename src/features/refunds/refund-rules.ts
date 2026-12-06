import type { Refund, RefundStatus } from './types'

export const REFUNDS_PAGE_SIZE = 10

export const refundNumber = (refund: Pick<Refund, 'id'>) => `REF-${refund.id}`

export const statusLabel: Record<RefundStatus, string> = {
  requested: 'Requested',
  approved: 'Approved',
  rejected: 'Rejected',
  refunded: 'Refunded',
}

/** Only a requested refund waits for a decision: approve or reject. */
export const canDecide = (refund: Pick<Refund, 'status'>) => refund.status === 'requested'

export const canMarkRefunded = (refund: Pick<Refund, 'status'>) => refund.status === 'approved'
