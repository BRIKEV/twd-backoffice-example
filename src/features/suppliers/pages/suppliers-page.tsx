import { PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'

import { EmptyState } from '@/components/empty-state'
import { ListPagination } from '@/components/list-pagination'
import { PageHeader } from '@/components/page-header'
import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { readPage } from '@/lib/list-query'
import { useRequest } from '@/lib/use-request'

import { suppliersApi } from '../api'
import { SupplierFormDialog } from '../components/supplier-form-dialog'
import { SuppliersTable } from '../components/suppliers-table'
import { SuppliersToolbar } from '../components/suppliers-toolbar'
import { SUPPLIERS_PAGE_SIZE } from '../supplier-rules'
import { SUPPLIER_STATUSES, type SupplierInput, type SuppliersFilter } from '../types'

// The filter lives in the URL, so a filtered list can be shared, bookmarked and reloaded.
const readFilter = (params: URLSearchParams): SuppliersFilter => {
  const status = params.get('status')
  return {
    search: params.get('search') ?? '',
    status: SUPPLIER_STATUSES.find((s) => s === status) ?? 'all',
    page: readPage(params),
  }
}

export function SuppliersPage() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const [isCreating, setIsCreating] = useState(false)
  const filter = readFilter(params)
  const suppliers = useRequest(
    (signal) => suppliersApi.list(filter, signal),
    [filter.search, filter.status, filter.page],
    { keepPrevious: true },
  )
  const isFiltered = filter.search !== '' || filter.status !== 'all'

  const update = (changes: Partial<SuppliersFilter>) => {
    // Any change other than the page itself starts again from page 1.
    const next = { ...filter, page: 1, ...changes }
    const search = new URLSearchParams()
    if (next.search) search.set('search', next.search)
    if (next.status !== 'all') search.set('status', next.status)
    if (next.page > 1) search.set('page', String(next.page))
    setParams(search)
  }

  const create = async (input: SupplierInput) => {
    try {
      const supplier = await suppliersApi.create(input)
      toast.success(`${supplier.name} added`)
      setIsCreating(false)
      await navigate(`/suppliers/${supplier.id}`)
    } catch {
      toast.error('Could not add the supplier')
    }
  }

  const page = suppliers.error ? undefined : suppliers.data

  return (
    <>
      <PageHeader
        title="Suppliers"
        description="The companies that supply your products."
        actions={
          <Button onClick={() => setIsCreating(true)}>
            <PlusIcon />
            New supplier
          </Button>
        }
      />
      <SupplierFormDialog
        open={isCreating}
        onOpenChange={setIsCreating}
        title="New supplier"
        description="New suppliers start as active."
        submitLabel="Add supplier"
        onSubmit={create}
      />
      <div className="space-y-4">
        <SuppliersToolbar filter={filter} onChange={update} />
        {suppliers.isLoading && !suppliers.data && (
          <Skeleton aria-label="Loading suppliers" className="h-64" />
        )}
        {!!suppliers.error && (
          <QueryError title="Could not load suppliers" onRetry={suppliers.reload} />
        )}
        {page?.total === 0 && (
          <EmptyState
            title={isFiltered ? 'No suppliers match your filters' : 'No suppliers yet'}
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
            <SuppliersTable suppliers={page.items} />
            <ListPagination
              page={filter.page}
              pageSize={SUPPLIERS_PAGE_SIZE}
              total={page.total}
              noun="suppliers"
              onPageChange={(next) => update({ page: next })}
            />
          </>
        )}
      </div>
    </>
  )
}
