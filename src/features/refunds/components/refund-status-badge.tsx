import { Badge } from '@/components/ui/badge'

import { statusLabel } from '../refund-rules'
import type { RefundStatus } from '../types'

const variant = {
  requested: 'secondary',
  approved: 'outline',
  rejected: 'destructive',
  refunded: 'default',
} as const

export function RefundStatusBadge({ status }: { status: RefundStatus }) {
  return <Badge variant={variant[status]}>{statusLabel[status]}</Badge>
}
