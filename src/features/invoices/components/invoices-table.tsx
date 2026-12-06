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

import type { Invoice } from '../types'
import { InvoiceStatusBadge } from './invoice-status-badge'

export function InvoicesTable({ invoices }: { invoices: Invoice[] }) {
  return (
    <Table aria-label="Invoices">
      <TableHeader>
        <TableRow>
          <TableHead>Number</TableHead>
          <TableHead>Customer</TableHead>
          <TableHead>Issued</TableHead>
          <TableHead>Due</TableHead>
          <TableHead className="text-right">Amount</TableHead>
          <TableHead>Status</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {invoices.map((invoice) => (
          <TableRow key={invoice.id}>
            <TableCell className="font-medium">
              <Link to={`/invoices/${invoice.id}`} className="hover:underline">
                {invoice.number}
              </Link>
            </TableCell>
            <TableCell>{invoice.customerName}</TableCell>
            <TableCell>{formatDate(invoice.issueDate)}</TableCell>
            <TableCell className={invoice.status === 'overdue' ? 'text-destructive' : undefined}>
              {formatDate(invoice.dueDate)}
            </TableCell>
            <TableCell className="text-right tabular-nums">{formatMoney(invoice.amount)}</TableCell>
            <TableCell>
              <InvoiceStatusBadge status={invoice.status} />
            </TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
