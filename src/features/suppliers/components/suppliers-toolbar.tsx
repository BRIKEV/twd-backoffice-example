import { SearchForm } from '@/components/search-form'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { statusLabel } from '../supplier-rules'
import { SUPPLIER_STATUSES, type SuppliersFilter } from '../types'

type SuppliersToolbarProps = {
  filter: SuppliersFilter
  onChange: (changes: Partial<SuppliersFilter>) => void
}

export function SuppliersToolbar({ filter, onChange }: SuppliersToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <SearchForm
        key={filter.search}
        label="Search suppliers"
        placeholder="Search by name, contact or country"
        defaultValue={filter.search}
        onSearch={(search) => onChange({ search })}
      />
      <Select
        value={filter.status}
        onValueChange={(status) => onChange({ status: status as SuppliersFilter['status'] })}
      >
        <SelectTrigger aria-label="Filter by status" className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All statuses</SelectItem>
          {SUPPLIER_STATUSES.map((status) => (
            <SelectItem key={status} value={status}>
              {statusLabel[status]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
