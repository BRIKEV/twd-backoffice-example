import { useSearchParams } from 'react-router'

import { EmptyState } from '@/components/empty-state'
import { ListPagination } from '@/components/list-pagination'
import { PageHeader } from '@/components/page-header'
import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { readPage } from '@/lib/list-query'
import { useRequest } from '@/lib/use-request'

import { invoicesApi } from '../api'
import { InvoicesSummary } from '../components/invoices-summary'
import { InvoicesTable } from '../components/invoices-table'
import { InvoicesToolbar } from '../components/invoices-toolbar'
import { INVOICES_PAGE_SIZE } from '../invoice-rules'
import { INVOICE_STATUSES, type InvoicesFilter } from '../types'

// The filter lives in the URL, so a filtered list can be shared, bookmarked and reloaded.
const readFilter = (params: URLSearchParams): InvoicesFilter => {
  const status = params.get('status')
  return {
    search: params.get('search') ?? '',
    status: INVOICE_STATUSES.find((s) => s === status) ?? 'all',
    page: readPage(params),
  }
}

export function InvoicesPage() {
  const [params, setParams] = useSearchParams()
  const filter = readFilter(params)
  const invoices = useRequest(
    (signal) => invoicesApi.list(filter, signal),
    [filter.search, filter.status, filter.page],
    { keepPrevious: true },
  )
  const isFiltered = filter.search !== '' || filter.status !== 'all'

  const update = (changes: Partial<InvoicesFilter>) => {
    // Any change other than the page itself starts again from page 1.
    const next = { ...filter, page: 1, ...changes }
    const search = new URLSearchParams()
    if (next.search) search.set('search', next.search)
    if (next.status !== 'all') search.set('status', next.status)
    if (next.page > 1) search.set('page', String(next.page))
    setParams(search)
  }

  const page = invoices.error ? undefined : invoices.data

  return (
    <>
      <PageHeader title="Invoices" description="What your customers owe and what they have paid." />
      <div className="space-y-4">
        <InvoicesSummary />
        <InvoicesToolbar filter={filter} onChange={update} />
        {invoices.isLoading && !invoices.data && (
          <Skeleton aria-label="Loading invoices" className="h-64" />
        )}
        {!!invoices.error && (
          <QueryError title="Could not load invoices" onRetry={invoices.reload} />
        )}
        {page?.total === 0 && (
          <EmptyState
            title={isFiltered ? 'No invoices match your filters' : 'No invoices yet'}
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
            <InvoicesTable invoices={page.items} />
            <ListPagination
              page={filter.page}
              pageSize={INVOICES_PAGE_SIZE}
              total={page.total}
              noun="invoices"
              onPageChange={(next) => update({ page: next })}
            />
          </>
        )}
      </div>
    </>
  )
}
