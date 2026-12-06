import { SearchForm } from '@/components/search-form'
import { Tabs, TabsList, TabsTrigger } from '@/components/ui/tabs'

import { statusLabel } from '../refund-rules'
import { REFUND_STATUSES, type RefundsFilter } from '../types'

type RefundsToolbarProps = {
  filter: RefundsFilter
  onChange: (changes: Partial<RefundsFilter>) => void
}

export function RefundsToolbar({ filter, onChange }: RefundsToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <Tabs
        value={filter.status}
        onValueChange={(status) => onChange({ status: status as RefundsFilter['status'] })}
      >
        <TabsList aria-label="Filter by status">
          <TabsTrigger value="all">All</TabsTrigger>
          {REFUND_STATUSES.map((status) => (
            <TabsTrigger key={status} value={status}>
              {statusLabel[status]}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
      <SearchForm
        key={filter.search}
        label="Search refunds"
        placeholder="Search by customer or reason"
        defaultValue={filter.search}
        onSearch={(search) => onChange({ search })}
      />
    </div>
  )
}
