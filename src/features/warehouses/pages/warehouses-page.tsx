import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { QueryError } from '@/components/query-error'
import { Skeleton } from '@/components/ui/skeleton'
import { useRequest } from '@/lib/use-request'

import { warehousesApi } from '../api'
import { WarehouseCard } from '../components/warehouse-card'
import { unitsStored } from '../warehouse-rules'

export function WarehousesPage() {
  // Two requests for the whole page: every card's usage is computed from the same stock list.
  const data = useRequest(
    (signal) => Promise.all([warehousesApi.list(signal), warehousesApi.allStock(signal)]),
    [],
  )
  const [warehouses, stock] = data.data ?? []

  return (
    <>
      <PageHeader
        title="Warehouses"
        description="Where the stock is, and how full each place is."
      />
      {data.isLoading && !data.data && (
        <Skeleton aria-label="Loading warehouses" className="h-40" />
      )}
      {!!data.error && <QueryError title="Could not load warehouses" onRetry={data.reload} />}
      {!data.error && warehouses?.length === 0 && <EmptyState title="No warehouses yet" />}
      {!data.error && warehouses && stock && warehouses.length > 0 && (
        <ul aria-label="Warehouses" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
          {warehouses.map((warehouse) => (
            <li key={warehouse.id}>
              <WarehouseCard warehouse={warehouse} used={unitsStored(warehouse.id, stock)} />
            </li>
          ))}
        </ul>
      )}
    </>
  )
}
