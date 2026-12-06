import { useSearchParams } from 'react-router'

import { EmptyState } from '@/components/empty-state'
import { ListPagination } from '@/components/list-pagination'
import { PageHeader } from '@/components/page-header'
import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { readPage } from '@/lib/list-query'
import { useRequest } from '@/lib/use-request'

import { paymentsApi } from '../api'
import { PaymentsTable } from '../components/payments-table'
import { PaymentsToolbar } from '../components/payments-toolbar'
import { RecordPaymentDialog } from '../components/record-payment-dialog'
import { PAYMENTS_PAGE_SIZE } from '../payment-rules'
import { PAYMENT_METHODS, PAYMENT_STATUSES, type PaymentsFilter } from '../types'

// The filter lives in the URL, so a filtered list can be shared, bookmarked and reloaded.
const readFilter = (params: URLSearchParams): PaymentsFilter => {
  const method = params.get('method')
  const status = params.get('status')
  return {
    search: params.get('search') ?? '',
    method: PAYMENT_METHODS.find((m) => m === method) ?? 'all',
    status: PAYMENT_STATUSES.find((s) => s === status) ?? 'all',
    page: readPage(params),
  }
}

export function PaymentsPage() {
  const [params, setParams] = useSearchParams()
  const filter = readFilter(params)
  const payments = useRequest(
    (signal) => paymentsApi.list(filter, signal),
    [filter.search, filter.method, filter.status, filter.page],
    { keepPrevious: true },
  )
  const isFiltered = filter.search !== '' || filter.method !== 'all' || filter.status !== 'all'

  const update = (changes: Partial<PaymentsFilter>) => {
    // Any change other than the page itself starts again from page 1.
    const next = { ...filter, page: 1, ...changes }
    const search = new URLSearchParams()
    if (next.search) search.set('search', next.search)
    if (next.method !== 'all') search.set('method', next.method)
    if (next.status !== 'all') search.set('status', next.status)
    if (next.page > 1) search.set('page', String(next.page))
    setParams(search)
  }

  const page = payments.error ? undefined : payments.data

  return (
    <>
      <PageHeader
        title="Payments"
        description="Money received against your invoices."
        actions={<RecordPaymentDialog onRecorded={payments.reload} />}
      />
      <div className="space-y-4">
        <PaymentsToolbar filter={filter} onChange={update} />
        {payments.isLoading && !payments.data && (
          <Skeleton aria-label="Loading payments" className="h-64" />
        )}
        {!!payments.error && (
          <QueryError title="Could not load payments" onRetry={payments.reload} />
        )}
        {page?.total === 0 && (
          <EmptyState
            title={isFiltered ? 'No payments match your filters' : 'No payments yet'}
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
            <PaymentsTable payments={page.items} />
            <ListPagination
              page={filter.page}
              pageSize={PAYMENTS_PAGE_SIZE}
              total={page.total}
              noun="payments"
              onPageChange={(next) => update({ page: next })}
            />
          </>
        )}
      </div>
    </>
  )
}
