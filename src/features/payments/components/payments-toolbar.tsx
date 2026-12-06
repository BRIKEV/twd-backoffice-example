import { SearchForm } from '@/components/search-form'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { methodLabel, statusLabel } from '../payment-rules'
import { PAYMENT_METHODS, PAYMENT_STATUSES, type PaymentsFilter } from '../types'

type PaymentsToolbarProps = {
  filter: PaymentsFilter
  onChange: (changes: Partial<PaymentsFilter>) => void
}

export function PaymentsToolbar({ filter, onChange }: PaymentsToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <SearchForm
        key={filter.search}
        label="Search payments"
        placeholder="Search by reference or customer"
        defaultValue={filter.search}
        onSearch={(search) => onChange({ search })}
      />
      <Select
        value={filter.method}
        onValueChange={(method) => onChange({ method: method as PaymentsFilter['method'] })}
      >
        <SelectTrigger aria-label="Filter by method" className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All methods</SelectItem>
          {PAYMENT_METHODS.map((method) => (
            <SelectItem key={method} value={method}>
              {methodLabel[method]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={filter.status}
        onValueChange={(status) => onChange({ status: status as PaymentsFilter['status'] })}
      >
        <SelectTrigger aria-label="Filter by status" className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All statuses</SelectItem>
          {PAYMENT_STATUSES.map((status) => (
            <SelectItem key={status} value={status}>
              {statusLabel[status]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
