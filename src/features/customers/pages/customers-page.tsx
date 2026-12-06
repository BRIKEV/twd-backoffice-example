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

import { customersApi } from '../api'
import { CustomerFormDialog } from '../components/customer-form-dialog'
import { CustomersTable } from '../components/customers-table'
import { CustomersToolbar } from '../components/customers-toolbar'
import { CUSTOMERS_PAGE_SIZE } from '../customer-rules'
import { CUSTOMER_STATUSES, type CustomerInput, type CustomersFilter } from '../types'

// The filter lives in the URL, so a filtered list can be shared, bookmarked and reloaded.
const readFilter = (params: URLSearchParams): CustomersFilter => {
  const status = params.get('status')
  return {
    search: params.get('search') ?? '',
    status: CUSTOMER_STATUSES.find((s) => s === status) ?? 'all',
    page: readPage(params),
  }
}

export function CustomersPage() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const [isCreating, setIsCreating] = useState(false)
  const filter = readFilter(params)
  const customers = useRequest(
    (signal) => customersApi.page(filter, signal),
    [filter.search, filter.status, filter.page],
    { keepPrevious: true },
  )
  const isFiltered = filter.search !== '' || filter.status !== 'all'

  const update = (changes: Partial<CustomersFilter>) => {
    // Any change other than the page itself starts again from page 1.
    const next = { ...filter, page: 1, ...changes }
    const search = new URLSearchParams()
    if (next.search) search.set('search', next.search)
    if (next.status !== 'all') search.set('status', next.status)
    if (next.page > 1) search.set('page', String(next.page))
    setParams(search)
  }

  const create = async (input: CustomerInput) => {
    try {
      const customer = await customersApi.create(input)
      toast.success(`${customer.name} added`)
      setIsCreating(false)
      await navigate(`/customers/${customer.id}`)
    } catch {
      toast.error('Could not add the customer')
    }
  }

  const page = customers.error ? undefined : customers.data

  return (
    <>
      <PageHeader
        title="Customers"
        description="The people and companies who buy from you."
        actions={
          <Button onClick={() => setIsCreating(true)}>
            <PlusIcon />
            New customer
          </Button>
        }
      />
      <CustomerFormDialog
        open={isCreating}
        onOpenChange={setIsCreating}
        title="New customer"
        description="New customers start as active."
        submitLabel="Add customer"
        onSubmit={create}
      />
      <div className="space-y-4">
        <CustomersToolbar filter={filter} onChange={update} />
        {customers.isLoading && !customers.data && (
          <Skeleton aria-label="Loading customers" className="h-64" />
        )}
        {!!customers.error && (
          <QueryError title="Could not load customers" onRetry={customers.reload} />
        )}
        {page?.total === 0 && (
          <EmptyState
            title={isFiltered ? 'No customers match your filters' : 'No customers yet'}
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
            <CustomersTable customers={page.items} />
            <ListPagination
              page={filter.page}
              pageSize={CUSTOMERS_PAGE_SIZE}
              total={page.total}
              noun="customers"
              onPageChange={(next) => update({ page: next })}
            />
          </>
        )}
      </div>
    </>
  )
}
