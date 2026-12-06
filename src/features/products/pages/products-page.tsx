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

import { productsApi } from '../api'
import { ProductsTable } from '../components/products-table'
import { ProductsToolbar } from '../components/products-toolbar'
import { PRODUCTS_PAGE_SIZE } from '../product-rules'
import { PRODUCT_CATEGORIES, type ProductsFilter } from '../types'

// The filter lives in the URL, so a filtered list can be shared, bookmarked and reloaded.
const readFilter = (params: URLSearchParams): ProductsFilter => {
  const category = params.get('category')
  return {
    search: params.get('search') ?? '',
    category: PRODUCT_CATEGORIES.find((c) => c === category) ?? 'all',
    lowStock: params.get('lowStock') === 'true',
    page: readPage(params),
  }
}

export function ProductsPage() {
  const [params, setParams] = useSearchParams()
  const filter = readFilter(params)
  const products = useRequest(
    (signal) => productsApi.list(filter, signal),
    [filter.search, filter.category, filter.lowStock, filter.page],
    { keepPrevious: true },
  )
  const isFiltered = filter.search !== '' || filter.category !== 'all' || filter.lowStock

  const update = (changes: Partial<ProductsFilter>) => {
    // Any change other than the page itself starts again from page 1.
    const next = { ...filter, page: 1, ...changes }
    const search = new URLSearchParams()
    if (next.search) search.set('search', next.search)
    if (next.category !== 'all') search.set('category', next.category)
    if (next.lowStock) search.set('lowStock', 'true')
    if (next.page > 1) search.set('page', String(next.page))
    setParams(search)
  }

  const page = products.error ? undefined : products.data

  return (
    <>
      <PageHeader
        title="Products"
        description="Everything you sell, with its price and stock."
        actions={
          <Button asChild>
            <Link to="/products/new">
              <PlusIcon />
              New product
            </Link>
          </Button>
        }
      />
      <div className="space-y-4">
        <ProductsToolbar filter={filter} onChange={update} />
        {products.isLoading && !products.data && (
          <Skeleton aria-label="Loading products" className="h-64" />
        )}
        {!!products.error && (
          <QueryError title="Could not load products" onRetry={products.reload} />
        )}
        {page?.total === 0 && (
          <EmptyState
            title={isFiltered ? 'No products match your filters' : 'No products yet'}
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
            <ProductsTable products={page.items} />
            <ListPagination
              page={filter.page}
              pageSize={PRODUCTS_PAGE_SIZE}
              total={page.total}
              noun="products"
              onPageChange={(next) => update({ page: next })}
            />
          </>
        )}
      </div>
    </>
  )
}
