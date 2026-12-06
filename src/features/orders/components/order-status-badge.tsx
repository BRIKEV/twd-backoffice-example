import { Badge } from '@/components/ui/badge'

import { statusLabel } from '../order-rules'
import type { OrderStatus } from '../types'

const variant = {
  draft: 'outline',
  pending: 'secondary',
  paid: 'default',
  shipped: 'default',
  cancelled: 'destructive',
} as const

export function OrderStatusBadge({ status }: { status: OrderStatus }) {
  return <Badge variant={variant[status]}>{statusLabel[status]}</Badge>
}
