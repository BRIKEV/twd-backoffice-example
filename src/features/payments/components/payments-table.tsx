import { Link } from 'react-router'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatDate, formatMoney } from '@/lib/format'

import { methodLabel } from '../payment-rules'
import type { Payment } from '../types'
import { PaymentStatusBadge } from './payment-status-badge'

export function PaymentsTable({ payments }: { payments: Payment[] }) {
  return (
    <Table aria-label="Payments">
      <TableHeader>
        <TableRow>
          <TableHead>Reference</TableHead>
          <TableHead>Invoice</TableHead>
          <TableHead>Customer</TableHead>
          <TableHead>Method</TableHead>
          <TableHead className="text-right">Amount</TableHead>
          <TableHead>Date</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {payments.map((payment) => (
          <TableRow key={payment.id}>
            <TableCell className="font-medium">{payment.reference}</TableCell>
            <TableCell>
              <Link to={`/invoices/${payment.invoiceId}`} className="hover:underline">
                {payment.invoiceNumber}
              </Link>
            </TableCell>
            <TableCell>{payment.customerName}</TableCell>
            <TableCell>{methodLabel[payment.method]}</TableCell>
            <TableCell className="text-right tabular-nums">{formatMoney(payment.amount)}</TableCell>
            <TableCell>{formatDate(payment.paidAt)}</TableCell>
            <TableCell>
              <PaymentStatusBadge status={payment.status} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
