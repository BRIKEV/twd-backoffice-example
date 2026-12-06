import {
  Table,
  TableBody,
  TableCell,
  TableFooter,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatMoney } from '@/lib/format'

import { lineTotal, orderTotal } from '../order-rules'
import type { Order } from '../types'

export function OrderLinesTable({ order }: { order: Order }) {
  return (
    <Table aria-label="Order lines">
      <TableHeader>
        <TableRow>
          <TableHead>Product</TableHead>
          <TableHead className="text-right">Quantity</TableHead>
          <TableHead className="text-right">Unit price</TableHead>
          <TableHead className="text-right">Line total</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {order.lines.map((line, index) => (
          <TableRow key={index}>
            <TableCell>{line.product}</TableCell>
            <TableCell className="text-right tabular-nums">{line.quantity}</TableCell>
            <TableCell className="text-right tabular-nums">{formatMoney(line.unitPrice)}</TableCell>
            <TableCell className="text-right tabular-nums">
              {formatMoney(lineTotal(line))}
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
      <TableFooter>
        <TableRow>
          <TableCell colSpan={3}>Total</TableCell>
          <TableCell className="text-right tabular-nums">
            {formatMoney(orderTotal(order))}
          </TableCell>
        </TableRow>
      </TableFooter>
    </Table>
  )
}
