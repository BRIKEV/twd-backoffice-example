import { Link } from 'react-router'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { orderNumber } from '@/features/orders/order-rules'
import { formatDate, formatMoney } from '@/lib/format'

import { refundNumber } from '../refund-rules'
import type { Refund } from '../types'
import { RefundStatusBadge } from './refund-status-badge'

export function RefundsTable({ refunds }: { refunds: Refund[] }) {
  return (
    <Table aria-label="Refunds">
      <TableHeader>
        <TableRow>
          <TableHead>Refund</TableHead>
          <TableHead>Order</TableHead>
          <TableHead>Customer</TableHead>
          <TableHead className="text-right">Amount</TableHead>
          <TableHead>Reason</TableHead>
          <TableHead>Requested</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {refunds.map((refund) => (
          <TableRow key={refund.id}>
            <TableCell className="font-medium">
              <Link to={`/refunds/${refund.id}`} className="hover:underline">
                {refundNumber(refund)}
              </Link>
            </TableCell>
            <TableCell>
              <Link to={`/orders/${refund.orderId}`} className="hover:underline">
                {orderNumber({ id: refund.orderId })}
              </Link>
            </TableCell>
            <TableCell>{refund.customerName}</TableCell>
            <TableCell className="text-right tabular-nums">{formatMoney(refund.amount)}</TableCell>
            <TableCell className="max-w-64 truncate">{refund.reason}</TableCell>
            <TableCell>{formatDate(refund.requestedAt)}</TableCell>
            <TableCell>
              <RefundStatusBadge status={refund.status} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
