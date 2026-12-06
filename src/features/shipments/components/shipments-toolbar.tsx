import { SearchForm } from '@/components/search-form'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { statusLabel } from '../shipment-rules'
import { CARRIERS, SHIPMENT_STATUSES, type ShipmentsFilter } from '../types'

type ShipmentsToolbarProps = {
  filter: ShipmentsFilter
  onChange: (changes: Partial<ShipmentsFilter>) => void
}

export function ShipmentsToolbar({ filter, onChange }: ShipmentsToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <SearchForm
        key={filter.search}
        label="Search shipments"
        placeholder="Search by tracking number or customer"
        defaultValue={filter.search}
        onSearch={(search) => onChange({ search })}
      />
      <Select
        value={filter.carrier}
        onValueChange={(carrier) => onChange({ carrier: carrier as ShipmentsFilter['carrier'] })}
      >
        <SelectTrigger aria-label="Filter by carrier" className="w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All carriers</SelectItem>
          {CARRIERS.map((carrier) => (
            <SelectItem key={carrier} value={carrier}>
              {carrier}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={filter.status}
        onValueChange={(status) => onChange({ status: status as ShipmentsFilter['status'] })}
      >
        <SelectTrigger aria-label="Filter by status" className="w-44">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All statuses</SelectItem>
          {SHIPMENT_STATUSES.map((status) => (
            <SelectItem key={status} value={status}>
              {statusLabel[status]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
