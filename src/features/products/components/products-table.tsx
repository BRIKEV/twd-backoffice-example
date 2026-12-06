import { Link } from 'react-router'

import { Badge } from '@/components/ui/badge'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatMoney } from '@/lib/format'

import { categoryLabel } from '../product-rules'
import type { Product } from '../types'
import { StockBadge } from './stock-badge'

export function ProductsTable({ products }: { products: Product[] }) {
  return (
    <Table aria-label="Products">
      <TableHeader>
        <TableRow>
          <TableHead>SKU</TableHead>
          <TableHead>Name</TableHead>
          <TableHead>Category</TableHead>
          <TableHead className="text-right">Price</TableHead>
          <TableHead>Stock</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {products.map((product) => (
          <TableRow key={product.id}>
            <TableCell className="text-muted-foreground">{product.sku}</TableCell>
            <TableCell className="font-medium">
              <Link to={`/products/${product.id}`} className="hover:underline">
                {product.name}
              </Link>
            </TableCell>
            <TableCell>{categoryLabel[product.category]}</TableCell>
            <TableCell className="text-right tabular-nums">{formatMoney(product.price)}</TableCell>
            <TableCell>
              <span className="flex items-center gap-2">
                <span className="w-8 text-right tabular-nums">{product.stock}</span>
                <StockBadge stock={product.stock} />
              </span>
            </TableCell>
            <TableCell>
              <Badge variant={product.active ? 'default' : 'outline'}>
                {product.active ? 'Active' : 'Archived'}
              </Badge>
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
