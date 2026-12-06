import { Badge } from '@/components/ui/badge'

import { statusLabel } from '../payment-rules'
import type { PaymentStatus } from '../types'

const variant = {
  completed: 'default',
  failed: 'destructive',
  pending: 'secondary',
} as const

export function PaymentStatusBadge({ status }: { status: PaymentStatus }) {
  return <Badge variant={variant[status]}>{statusLabel[status]}</Badge>
}
