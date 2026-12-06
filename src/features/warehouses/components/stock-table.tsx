import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatNumber } from '@/lib/format'

import type { StockItem } from '../types'

export function StockTable({ stock }: { stock: StockItem[] }) {
  return (
    <Table aria-label="Stock">
      <TableHeader>
        <TableRow>
          <TableHead>Product</TableHead>
          <TableHead>SKU</TableHead>
          <TableHead className="text-right">Quantity</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {stock.map((item) => (
          <TableRow key={item.id}>
            <TableCell className="font-medium">{item.productName}</TableCell>
            <TableCell>{item.sku}</TableCell>
            <TableCell className="text-right tabular-nums">{formatNumber(item.quantity)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
