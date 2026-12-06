import { Link } from 'react-router'

import { EmptyState } from '@/components/empty-state'
import { QueryError } from '@/components/query-error'
import { Badge } from '@/components/ui/badge'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { orderNumber, orderTotal, statusLabel } from '@/features/orders/order-rules'
import { formatDate, formatMoney } from '@/lib/format'
import { useRequest } from '@/lib/use-request'

import { customersApi } from '../api'

export function CustomerOrders({ customerId }: { customerId: number }) {
  const orders = useRequest((signal) => customersApi.orders(customerId, signal), [customerId])

  if (orders.error) return <QueryError title="Could not load the orders" onRetry={orders.reload} />
  if (!orders.data) return <Skeleton aria-label="Loading orders" className="h-32" />
  if (orders.data.length === 0) return <EmptyState title="This customer has no orders yet" />

  return (
    <Table aria-label="Customer orders">
      <TableHeader>
        <TableRow>
          <TableHead>Order</TableHead>
          <TableHead>Status</TableHead>
          <TableHead className="text-right">Total</TableHead>
          <TableHead>Created</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {orders.data.map((order) => (
          <TableRow key={order.id}>
            <TableCell className="font-medium">
              <Link to={`/orders/${order.id}`} className="hover:underline">
                {orderNumber(order)}
              </Link>
            </TableCell>
            <TableCell>
              <Badge variant="outline">{statusLabel[order.status]}</Badge>
            </TableCell>
            <TableCell className="text-right tabular-nums">
              {formatMoney(orderTotal(order))}
            </TableCell>
            <TableCell>{formatDate(order.createdAt)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
