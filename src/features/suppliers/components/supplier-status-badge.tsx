import { Badge } from '@/components/ui/badge'

export function SupplierStatusBadge({ active }: { active: boolean }) {
  return <Badge variant={active ? 'default' : 'outline'}>{active ? 'Active' : 'Inactive'}</Badge>
}
