import { Link, useSearchParams } from 'react-router'

import { EmptyState } from '@/components/empty-state'
import { ListPagination } from '@/components/list-pagination'
import { PageHeader } from '@/components/page-header'
import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { readPage } from '@/lib/list-query'
import { useRequest } from '@/lib/use-request'

import { ticketsApi } from '../api'
import { TicketsTable } from '../components/tickets-table'
import { TicketsToolbar } from '../components/tickets-toolbar'
import { TICKETS_PAGE_SIZE } from '../ticket-rules'
import { ASSIGNEES, TICKET_PRIORITIES, TICKET_STATUSES, type TicketsFilter } from '../types'

// The filter lives in the URL, so a filtered inbox can be shared, bookmarked and reloaded.
const readFilter = (params: URLSearchParams): TicketsFilter => {
  const status = params.get('status')
  const priority = params.get('priority')
  const assignee = params.get('assignee')
  return {
    search: params.get('search') ?? '',
    status: TICKET_STATUSES.find((s) => s === status) ?? 'all',
    priority: TICKET_PRIORITIES.find((p) => p === priority) ?? 'all',
    assignee: ASSIGNEES.find((a) => a === assignee) ?? 'all',
    page: readPage(params),
  }
}

export function TicketsPage() {
  const [params, setParams] = useSearchParams()
  const filter = readFilter(params)
  const tickets = useRequest(
    (signal) => ticketsApi.list(filter, signal),
    [filter.search, filter.status, filter.priority, filter.assignee, filter.page],
    { keepPrevious: true },
  )
  const isFiltered =
    filter.search !== '' ||
    filter.status !== 'all' ||
    filter.priority !== 'all' ||
    filter.assignee !== 'all'

  const update = (changes: Partial<TicketsFilter>) => {
    // Any change other than the page itself starts again from page 1.
    const next = { ...filter, page: 1, ...changes }
    const search = new URLSearchParams()
    if (next.search) search.set('search', next.search)
    if (next.status !== 'all') search.set('status', next.status)
    if (next.priority !== 'all') search.set('priority', next.priority)
    if (next.assignee !== 'all') search.set('assignee', next.assignee)
    if (next.page > 1) search.set('page', String(next.page))
    setParams(search)
  }

  const page = tickets.error ? undefined : tickets.data

  return (
    <>
      <PageHeader
        title="Tickets"
        description="Questions and problems from your customers."
        actions={
          <Button variant="outline" asChild>
            <Link to="/tickets/board">Board view</Link>
          </Button>
        }
      />
      <div className="space-y-4">
        <TicketsToolbar filter={filter} onChange={update} />
        {tickets.isLoading && !tickets.data && (
          <Skeleton aria-label="Loading tickets" className="h-64" />
        )}
        {!!tickets.error && <QueryError title="Could not load tickets" onRetry={tickets.reload} />}
        {page?.total === 0 && (
          <EmptyState
            title={isFiltered ? 'No tickets match your filters' : 'No tickets yet'}
            action={
              isFiltered && (
                <Button variant="link" onClick={() => setParams(new URLSearchParams())}>
                  Clear filters
                </Button>
              )
            }
          />
        )}
        {page && page.total > 0 && (
          <>
            <TicketsTable tickets={page.items} />
            <ListPagination
              page={filter.page}
              pageSize={TICKETS_PAGE_SIZE}
              total={page.total}
              noun="tickets"
              onPageChange={(next) => update({ page: next })}
            />
          </>
        )}
      </div>
    </>
  )
}
