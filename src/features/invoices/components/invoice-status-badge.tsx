import { Badge } from '@/components/ui/badge'

import { statusLabel } from '../invoice-rules'
import type { InvoiceStatus } from '../types'

const variant = {
  draft: 'outline',
  sent: 'secondary',
  paid: 'default',
  overdue: 'destructive',
  void: 'ghost',
} as const

export function InvoiceStatusBadge({ status }: { status: InvoiceStatus }) {
  return <Badge variant={variant[status]}>{statusLabel[status]}</Badge>
}
