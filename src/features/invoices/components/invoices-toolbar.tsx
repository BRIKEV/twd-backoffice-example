import { SearchForm } from '@/components/search-form'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { statusLabel } from '../invoice-rules'
import { INVOICE_STATUSES, type InvoicesFilter } from '../types'

type InvoicesToolbarProps = {
  filter: InvoicesFilter
  onChange: (changes: Partial<InvoicesFilter>) => void
}

export function InvoicesToolbar({ filter, onChange }: InvoicesToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <SearchForm
        key={filter.search}
        label="Search invoices"
        placeholder="Search by number or customer"
        defaultValue={filter.search}
        onSearch={(search) => onChange({ search })}
      />
      <Select
        value={filter.status}
        onValueChange={(status) => onChange({ status: status as InvoicesFilter['status'] })}
      >
        <SelectTrigger aria-label="Filter by status" className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All statuses</SelectItem>
          {INVOICE_STATUSES.map((status) => (
            <SelectItem key={status} value={status}>
              {statusLabel[status]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
