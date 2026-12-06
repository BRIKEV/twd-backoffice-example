import { useNavigate } from 'react-router'
import { toast } from 'sonner'

import { PageHeader } from '@/components/page-header'

import { productsApi } from '../api'
import { ProductForm } from '../components/product-form'
import type { ProductInput } from '../types'

export function NewProductPage() {
  const navigate = useNavigate()

  const create = async (input: ProductInput) => {
    try {
      const product = await productsApi.create(input)
      toast.success(`${product.name} created`)
      await navigate(`/products/${product.id}`)
    } catch {
      toast.error('Could not create the product')
    }
  }

  return (
    <>
      <PageHeader title="New product" description="Add a product to the catalog." />
      <ProductForm submitLabel="Create product" onSubmit={create} />
    </>
  )
}
