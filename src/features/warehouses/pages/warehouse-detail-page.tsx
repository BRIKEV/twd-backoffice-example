import { ArrowRightLeftIcon } from 'lucide-react'
import { useState } from 'react'
import { toast } from 'sonner'

import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { NotFound } from '@/components/not-found'
import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Input } from '@/components/ui/input'
import { Skeleton } from '@/components/ui/skeleton'
import { isNotFound } from '@/lib/http'
import { useRequest } from '@/lib/use-request'
import { formatNumber } from '@/lib/format'

import { warehousesApi } from '../api'
import { StockTable } from '../components/stock-table'
import { TransferStockDialog } from '../components/transfer-stock-dialog'
import type { TransferInput } from '../types'
import { useWarehouseId } from '../use-warehouse-id'
import { filterStock } from '../warehouse-rules'

export function WarehouseDetailPage() {
  const id = useWarehouseId()
  const warehouse = useRequest((signal) => warehousesApi.get(id, signal), [id])
  const stock = useRequest((signal) => warehousesApi.stock(id, signal), [id])
  const [productFilter, setProductFilter] = useState('')
  const [isTransferOpen, setIsTransferOpen] = useState(false)

  if (warehouse.error) {
    if (isNotFound(warehouse.error)) {
      return (
        <NotFound
          thing="Warehouse"
          description="It may have been closed."
          backTo="/warehouses"
          backLabel="Back to warehouses"
        />
      )
    }
    return <QueryError title="Could not load the warehouse" onRetry={warehouse.reload} />
  }

  if (!warehouse.data) return <Skeleton aria-label="Loading warehouse" className="h-96" />

  const current = warehouse.data
  const rows = stock.error ? undefined : stock.data
  const visible = rows && filterStock(rows, productFilter)

  const transfer = async (input: TransferInput) => {
    try {
      await warehousesApi.transfer(input)
      toast.success(`Moved ${formatNumber(input.quantity)} × ${input.from.productName}`)
      setIsTransferOpen(false)
      stock.reload()
    } catch {
      toast.error('Could not transfer the stock')
    }
  }

  return (
    <>
      <PageHeader
        title={current.name}
        description={`${current.code} · ${current.city}, ${current.country}`}
        actions={
          <Button disabled={!rows || rows.length === 0} onClick={() => setIsTransferOpen(true)}>
            <ArrowRightLeftIcon />
            Transfer stock
          </Button>
        }
      />
      <Card>
        <CardHeader>
          <CardTitle>
            <h2>Stock</h2>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          <Input
            aria-label="Filter products"
            placeholder="Filter by product"
            value={productFilter}
            onChange={(event) => setProductFilter(event.target.value)}
            className="w-72"
          />
          {stock.isLoading && !stock.data && (
            <Skeleton aria-label="Loading stock" className="h-40" />
          )}
          {!!stock.error && <QueryError title="Could not load the stock" onRetry={stock.reload} />}
          {rows?.length === 0 && <EmptyState title="No stock in this warehouse" />}
          {rows && rows.length > 0 && visible?.length === 0 && (
            <EmptyState title="No products match the filter" />
          )}
          {visible && visible.length > 0 && <StockTable stock={visible} />}
        </CardContent>
      </Card>
      {rows && (
        <TransferStockDialog
          open={isTransferOpen}
          onOpenChange={setIsTransferOpen}
          source={current}
          stock={rows}
          onSubmit={transfer}
        />
      )}
    </>
  )
}
