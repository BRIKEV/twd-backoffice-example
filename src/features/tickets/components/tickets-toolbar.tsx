import { SearchForm } from '@/components/search-form'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { priorityLabel, statusLabel } from '../ticket-rules'
import { ASSIGNEES, TICKET_PRIORITIES, TICKET_STATUSES, type TicketsFilter } from '../types'

type TicketsToolbarProps = {
  filter: TicketsFilter
  onChange: (changes: Partial<TicketsFilter>) => void
}

export function TicketsToolbar({ filter, onChange }: TicketsToolbarProps) {
  return (
    <div className="flex flex-wrap items-center gap-3">
      <SearchForm
        key={filter.search}
        label="Search tickets"
        placeholder="Search by subject or customer"
        defaultValue={filter.search}
        onSearch={(search) => onChange({ search })}
      />
      <Select
        value={filter.status}
        onValueChange={(status) => onChange({ status: status as TicketsFilter['status'] })}
      >
        <SelectTrigger aria-label="Filter by status" className="w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All statuses</SelectItem>
          {TICKET_STATUSES.map((status) => (
            <SelectItem key={status} value={status}>
              {statusLabel[status]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={filter.priority}
        onValueChange={(priority) => onChange({ priority: priority as TicketsFilter['priority'] })}
      >
        <SelectTrigger aria-label="Filter by priority" className="w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All priorities</SelectItem>
          {TICKET_PRIORITIES.map((priority) => (
            <SelectItem key={priority} value={priority}>
              {priorityLabel[priority]}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      <Select
        value={filter.assignee}
        onValueChange={(assignee) => onChange({ assignee: assignee as TicketsFilter['assignee'] })}
      >
        <SelectTrigger aria-label="Filter by assignee" className="w-40">
          <SelectValue />
        </SelectTrigger>
        <SelectContent>
          <SelectItem value="all">All assignees</SelectItem>
          {ASSIGNEES.map((assignee) => (
            <SelectItem key={assignee} value={assignee}>
              {assignee}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
    </div>
  )
}
