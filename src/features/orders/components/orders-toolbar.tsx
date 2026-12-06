import { SearchForm } from '@/components/search-form'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { statusLabel } from '../order-rules'
import { ORDER_STATUSES, type OrdersFilter } from '../types'

type OrdersToolbarProps = {
  filter: OrdersFilter
  onChange: (changes: Partial<OrdersFilter>) => void
}

export function OrdersToolbar({ filter, onChange }: OrdersToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <SearchForm
        key={filter.search}
        label="Search orders"
        placeholder="Search by customer or product"
        defaultValue={filter.search}
        onSearch={(search) => onChange({ search })}
      />
      <Select
        value={filter.status}
        onValueChange={(status) => onChange({ status: status as OrdersFilter['status'] })}
      >
        <SelectTrigger aria-label="Filter by status" className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All statuses</SelectItem>
          {ORDER_STATUSES.map((status) => (
            <SelectItem key={status} value={status}>
              {statusLabel[status]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
