import { Badge } from '@/components/ui/badge'

import { statusLabel } from '../customer-rules'
import type { CustomerStatus } from '../types'

export function CustomerStatusBadge({ status }: { status: CustomerStatus }) {
  return <Badge variant={status === 'active' ? 'default' : 'outline'}>{statusLabel[status]}</Badge>
}
