import { PlusIcon } from 'lucide-react'
import { Link, useSearchParams } from 'react-router'

import { EmptyState } from '@/components/empty-state'
import { ListPagination } from '@/components/list-pagination'
import { PageHeader } from '@/components/page-header'
import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { can } from '@/features/auth/permissions'
import { useUser } from '@/features/auth/session'
import { readPage } from '@/lib/list-query'
import { useRequest } from '@/lib/use-request'

import { ordersApi } from '../api'
import { OrdersTable } from '../components/orders-table'
import { OrdersToolbar } from '../components/orders-toolbar'
import { ORDERS_PAGE_SIZE } from '../order-rules'
import { ORDER_STATUSES, type OrdersFilter } from '../types'

// The filter lives in the URL, so a filtered list can be shared, bookmarked and reloaded.
const readFilter = (params: URLSearchParams): OrdersFilter => {
  const status = params.get('status')
  return {
    search: params.get('search') ?? '',
    status: ORDER_STATUSES.find((s) => s === status) ?? 'all',
    page: readPage(params),
  }
}

export function OrdersPage() {
  const user = useUser()
  const [params, setParams] = useSearchParams()
  const filter = readFilter(params)
  const orders = useRequest(
    (signal) => ordersApi.list(filter, signal),
    [filter.search, filter.status, filter.page],
    { keepPrevious: true },
  )
  const isFiltered = filter.search !== '' || filter.status !== 'all'

  const update = (changes: Partial<OrdersFilter>) => {
    // Any change other than the page itself starts again from page 1.
    const next = { ...filter, page: 1, ...changes }
    const search = new URLSearchParams()
    if (next.search) search.set('search', next.search)
    if (next.status !== 'all') search.set('status', next.status)
    if (next.page > 1) search.set('page', String(next.page))
    setParams(search)
  }

  const page = orders.error ? undefined : orders.data

  return (
    <>
      <PageHeader
        title="Orders"
        description="Every order placed by your customers."
        actions={
          can(user, 'orders:write') && (
            <Button asChild>
              <Link to="/orders/new">
                <PlusIcon />
                New order
              </Link>
            </Button>
          )
        }
      />
      <div className="space-y-4">
        <OrdersToolbar filter={filter} onChange={update} />
        {orders.isLoading && !orders.data && (
          <Skeleton aria-label="Loading orders" className="h-64" />
        )}
        {!!orders.error && <QueryError title="Could not load orders" onRetry={orders.reload} />}
        {page?.total === 0 && (
          <EmptyState
            title={isFiltered ? 'No orders match your filters' : 'No orders yet'}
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
            <OrdersTable orders={page.items} />
            <ListPagination
              page={filter.page}
              pageSize={ORDERS_PAGE_SIZE}
              total={page.total}
              noun="orders"
              onPageChange={(next) => update({ page: next })}
            />
          </>
        )}
      </div>
    </>
  )
}
