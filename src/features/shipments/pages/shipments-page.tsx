import { useSearchParams } from 'react-router'

import { EmptyState } from '@/components/empty-state'
import { ListPagination } from '@/components/list-pagination'
import { PageHeader } from '@/components/page-header'
import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { readPage } from '@/lib/list-query'
import { useRequest } from '@/lib/use-request'

import { shipmentsApi } from '../api'
import { ShipmentsTable } from '../components/shipments-table'
import { ShipmentsToolbar } from '../components/shipments-toolbar'
import { SHIPMENTS_PAGE_SIZE } from '../shipment-rules'
import { CARRIERS, SHIPMENT_STATUSES, type ShipmentsFilter } from '../types'

// The filter lives in the URL, so a filtered list can be shared, bookmarked and reloaded.
const readFilter = (params: URLSearchParams): ShipmentsFilter => {
  const carrier = params.get('carrier')
  const status = params.get('status')
  return {
    search: params.get('search') ?? '',
    carrier: CARRIERS.find((c) => c === carrier) ?? 'all',
    status: SHIPMENT_STATUSES.find((s) => s === status) ?? 'all',
    page: readPage(params),
  }
}

export function ShipmentsPage() {
  const [params, setParams] = useSearchParams()
  const filter = readFilter(params)
  const shipments = useRequest(
    (signal) => shipmentsApi.list(filter, signal),
    [filter.search, filter.carrier, filter.status, filter.page],
    { keepPrevious: true },
  )
  const isFiltered = filter.search !== '' || filter.carrier !== 'all' || filter.status !== 'all'

  const update = (changes: Partial<ShipmentsFilter>) => {
    // Any change other than the page itself starts again from page 1.
    const next = { ...filter, page: 1, ...changes }
    const search = new URLSearchParams()
    if (next.search) search.set('search', next.search)
    if (next.carrier !== 'all') search.set('carrier', next.carrier)
    if (next.status !== 'all') search.set('status', next.status)
    if (next.page > 1) search.set('page', String(next.page))
    setParams(search)
  }

  const page = shipments.error ? undefined : shipments.data

  return (
    <>
      <PageHeader title="Shipments" description="Every parcel on its way to a customer." />
      <div className="space-y-4">
        <ShipmentsToolbar filter={filter} onChange={update} />
        {shipments.isLoading && !shipments.data && (
          <Skeleton aria-label="Loading shipments" className="h-64" />
        )}
        {!!shipments.error && (
          <QueryError title="Could not load shipments" onRetry={shipments.reload} />
        )}
        {page?.total === 0 && (
          <EmptyState
            title={isFiltered ? 'No shipments match your filters' : 'No shipments yet'}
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
            <ShipmentsTable shipments={page.items} />
            <ListPagination
              page={filter.page}
              pageSize={SHIPMENTS_PAGE_SIZE}
              total={page.total}
              noun="shipments"
              onPageChange={(next) => update({ page: next })}
            />
          </>
        )}
      </div>
    </>
  )
}
