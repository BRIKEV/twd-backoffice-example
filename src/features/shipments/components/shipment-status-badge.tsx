import { Badge } from '@/components/ui/badge'

import { statusLabel } from '../shipment-rules'
import type { ShipmentStatus } from '../types'

const variant = {
  label_created: 'outline',
  in_transit: 'secondary',
  delivered: 'default',
  returned: 'destructive',
} as const

export function ShipmentStatusBadge({ status }: { status: ShipmentStatus }) {
  return <Badge variant={variant[status]}>{statusLabel[status]}</Badge>
}
