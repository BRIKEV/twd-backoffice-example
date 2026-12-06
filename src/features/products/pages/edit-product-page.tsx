import { toast } from 'sonner'

import { NotFound } from '@/components/not-found'
import { PageHeader } from '@/components/page-header'
import { QueryError } from '@/components/query-error'
import { Skeleton } from '@/components/ui/skeleton'
import { isNotFound } from '@/lib/http'
import { useRequest } from '@/lib/use-request'

import { productsApi } from '../api'
import { ProductForm } from '../components/product-form'
import { StockBadge } from '../components/stock-badge'
import type { ProductInput } from '../types'
import { useProductId } from '../use-product-id'

export function EditProductPage() {
  const id = useProductId()
  const product = useRequest((signal) => productsApi.get(id, signal), [id])

  if (product.error) {
    if (isNotFound(product.error)) {
      return <NotFound thing="Product" backTo="/products" backLabel="Back to products" />
    }
    return <QueryError title="Could not load the product" onRetry={product.reload} />
  }

  if (!product.data) {
    return <Skeleton aria-label="Loading product" className="h-96" />
  }

  const { id: _, ...values } = product.data

  const save = async (input: ProductInput) => {
    try {
      product.setData(await productsApi.update(id, input))
      toast.success(`${input.name} saved`)
    } catch {
      toast.error(`Could not save ${values.name}`)
    }
  }

  return (
    <>
      <PageHeader
        title={
          <>
            {values.name}
            <StockBadge stock={values.stock} />
          </>
        }
        description={values.sku}
      />
      <ProductForm defaultValues={values} submitLabel="Save changes" onSubmit={save} />
    </>
  )
}
