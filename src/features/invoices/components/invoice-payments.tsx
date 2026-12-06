import { QueryError } from '@/components/query-error'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { PaymentStatusBadge } from '@/features/payments/components/payment-status-badge'
import { methodLabel } from '@/features/payments/payment-rules'
import type { Payment } from '@/features/payments/types'
import { formatDate, formatMoney } from '@/lib/format'

type InvoicePaymentsProps = {
  payments?: Payment[]
  error: unknown
  onRetry: () => void
}

export function InvoicePayments({ payments, error, onRetry }: InvoicePaymentsProps) {
  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Payments</h2>
        </CardTitle>
      </CardHeader>
      <CardContent>
        {!!error && <QueryError title="Could not load payments" onRetry={onRetry} />}
        {!error && !payments && <Skeleton aria-label="Loading payments" className="h-12" />}
        {payments?.length === 0 && <p className="text-muted-foreground">No payments yet.</p>}
        {payments && payments.length > 0 && (
          <Table aria-label="Payments">
            <TableHeader>
              <TableRow>
                <TableHead>Reference</TableHead>
                <TableHead>Method</TableHead>
                <TableHead>Date</TableHead>
                <TableHead className="text-right">Amount</TableHead>
                <TableHead>Status</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {payments.map((payment) => (
                <TableRow key={payment.id}>
                  <TableCell className="font-medium">{payment.reference}</TableCell>
                  <TableCell>{methodLabel[payment.method]}</TableCell>
                  <TableCell>{formatDate(payment.paidAt)}</TableCell>
                  <TableCell className="text-right tabular-nums">
                    {formatMoney(payment.amount)}
                  </TableCell>
                  <TableCell>
                    <PaymentStatusBadge status={payment.status} />
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        )}
      </CardContent>
    </Card>
  )
}
