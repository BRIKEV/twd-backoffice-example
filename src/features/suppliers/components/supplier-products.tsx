import { Link } from 'react-router'

import { EmptyState } from '@/components/empty-state'
import { QueryError } from '@/components/query-error'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatMoney } from '@/lib/format'
import { useRequest } from '@/lib/use-request'

import { suppliersApi } from '../api'

export function SupplierProducts({ supplierId }: { supplierId: number }) {
  const products = useRequest((signal) => suppliersApi.products(supplierId, signal), [supplierId])

  if (products.error) {
    return <QueryError title="Could not load the products" onRetry={products.reload} />
  }
  if (!products.data) return <Skeleton aria-label="Loading products" className="h-32" />
  if (products.data.length === 0) return <EmptyState title="This supplier has no products yet" />

  return (
    <Table aria-label="Supplied products">
      <TableHeader>
        <TableRow>
          <TableHead>SKU</TableHead>
          <TableHead>Product</TableHead>
          <TableHead className="text-right">Price</TableHead>
          <TableHead className="text-right">Stock</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {products.data.map((product) => (
          <TableRow key={product.id}>
            <TableCell>{product.sku}</TableCell>
            <TableCell className="font-medium">
              <Link to={`/products/${product.id}`} className="hover:underline">
                {product.name}
              </Link>
            </TableCell>
            <TableCell className="text-right tabular-nums">{formatMoney(product.price)}</TableCell>
            <TableCell className="text-right tabular-nums">{product.stock}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
