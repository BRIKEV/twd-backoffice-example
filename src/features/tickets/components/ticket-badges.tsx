import { Badge } from '@/components/ui/badge'

import { priorityLabel, statusLabel } from '../ticket-rules'
import type { TicketPriority, TicketStatus } from '../types'

const statusVariant = {
  open: 'default',
  pending: 'secondary',
  closed: 'outline',
} as const

const priorityVariant = {
  low: 'outline',
  medium: 'secondary',
  high: 'default',
  urgent: 'destructive',
} as const

export function TicketStatusBadge({ status }: { status: TicketStatus }) {
  return <Badge variant={statusVariant[status]}>{statusLabel[status]}</Badge>
}

export function TicketPriorityBadge({ priority }: { priority: TicketPriority }) {
  return <Badge variant={priorityVariant[priority]}>{priorityLabel[priority]}</Badge>
}
