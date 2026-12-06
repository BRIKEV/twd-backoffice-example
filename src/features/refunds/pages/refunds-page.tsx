import { PlusIcon } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'

import { EmptyState } from '@/components/empty-state'
import { ListPagination } from '@/components/list-pagination'
import { PageHeader } from '@/components/page-header'
import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { readPage } from '@/lib/list-query'
import { useRequest } from '@/lib/use-request'

import { refundsApi } from '../api'
import { RefundsTable } from '../components/refunds-table'
import { RefundsToolbar } from '../components/refunds-toolbar'
import { REFUNDS_PAGE_SIZE } from '../refund-rules'
import { REFUND_STATUSES, type RefundsFilter } from '../types'

// The filter lives in the URL, so a filtered list can be shared, bookmarked and reloaded.
const readFilter = (params: URLSearchParams): RefundsFilter => {
  const status = params.get('status')
  return {
    search: params.get('search') ?? '',
    status: REFUND_STATUSES.find((s) => s === status) ?? 'all',
    page: readPage(params),
  }
}

export function RefundsPage() {
  const [params, setParams] = useSearchParams()
  const filter = readFilter(params)
  const refunds = useRequest(
    (signal) => refundsApi.list(filter, signal),
    [filter.search, filter.status, filter.page],
    { keepPrevious: true },
  )
  const isFiltered = filter.search !== '' || filter.status !== 'all'

  const update = (changes: Partial<RefundsFilter>) => {
    // Any change other than the page itself starts again from page 1.
    const next = { ...filter, page: 1, ...changes }
    const search = new URLSearchParams()
    if (next.search) search.set('search', next.search)
    if (next.status !== 'all') search.set('status', next.status)
    if (next.page > 1) search.set('page', String(next.page))
    setParams(search)
  }

  const page = refunds.error ? undefined : refunds.data

  return (
    <>
      <PageHeader
        title="Refunds"
        description="Money customers asked to get back, and what was decided."
        actions={
          <Button asChild>
            <Link to="/refunds/new">
              <PlusIcon />
              New refund
            </Link>
          </Button>
        }
      />
      <div className="space-y-4">
        <RefundsToolbar filter={filter} onChange={update} />
        {refunds.isLoading && !refunds.data && (
          <Skeleton aria-label="Loading refunds" className="h-64" />
        )}
        {!!refunds.error && <QueryError title="Could not load refunds" onRetry={refunds.reload} />}
        {page?.total === 0 && (
          <EmptyState
            title={isFiltered ? 'No refunds match your filters' : 'No refunds yet'}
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
            <RefundsTable refunds={page.items} />
            <ListPagination
              page={filter.page}
              pageSize={REFUNDS_PAGE_SIZE}
              total={page.total}
              noun="refunds"
              onPageChange={(next) => update({ page: next })}
            />
          </>
        )}
      </div>
    </>
  )
}
