import { SearchForm } from '@/components/search-form'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { statusLabel } from '../customer-rules'
import { CUSTOMER_STATUSES, type CustomersFilter } from '../types'

type CustomersToolbarProps = {
  filter: CustomersFilter
  onChange: (changes: Partial<CustomersFilter>) => void
}

export function CustomersToolbar({ filter, onChange }: CustomersToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <SearchForm
        key={filter.search}
        label="Search customers"
        placeholder="Search by name, company or email"
        defaultValue={filter.search}
        onSearch={(search) => onChange({ search })}
      />
      <Select
        value={filter.status}
        onValueChange={(status) => onChange({ status: status as CustomersFilter['status'] })}
      >
        <SelectTrigger aria-label="Filter by status" className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All statuses</SelectItem>
          {CUSTOMER_STATUSES.map((status) => (
            <SelectItem key={status} value={status}>
              {statusLabel[status]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
