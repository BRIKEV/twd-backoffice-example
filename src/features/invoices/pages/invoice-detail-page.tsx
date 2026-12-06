import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'

import { ConfirmAction } from '@/components/confirm-action'
import { NotFound } from '@/components/not-found'
import { PageHeader } from '@/components/page-header'
import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { orderNumber } from '@/features/orders/order-rules'
import { paymentsApi } from '@/features/payments/api'
import type { PaymentMethod } from '@/features/payments/types'
import { formatDate, formatMoney } from '@/lib/format'
import { isNotFound } from '@/lib/http'
import { useRequest } from '@/lib/use-request'

import { invoicesApi } from '../api'
import { InvoicePayments } from '../components/invoice-payments'
import { InvoiceStatusBadge } from '../components/invoice-status-badge'
import { RecordPaymentDialog } from '../components/record-payment-dialog'
import { canRecordPayment, canSend, canVoid } from '../invoice-rules'
import type { InvoiceStatus } from '../types'
import { useInvoiceId } from '../use-invoice-id'

export function InvoiceDetailPage() {
  const id = useInvoiceId()
  const invoice = useRequest((signal) => invoicesApi.get(id, signal), [id])
  const payments = useRequest((signal) => paymentsApi.forInvoice(id, signal), [id])
  const [isSaving, setIsSaving] = useState(false)
  const [isPaying, setIsPaying] = useState(false)

  if (invoice.error) {
    if (isNotFound(invoice.error)) {
      return <NotFound thing="Invoice" backTo="/invoices" backLabel="Back to invoices" />
    }
    return <QueryError title="Could not load the invoice" onRetry={invoice.reload} />
  }

  if (!invoice.data) return <Skeleton aria-label="Loading invoice" className="h-96" />

  const current = invoice.data

  const moveTo = async (status: InvoiceStatus, done: string) => {
    setIsSaving(true)
    try {
      invoice.setData(await invoicesApi.changeStatus(id, status))
      toast.success(done)
    } catch {
      toast.error(`Could not update ${current.number}`)
    } finally {
      setIsSaving(false)
    }
  }

  const recordPayment = async (method: PaymentMethod) => {
    try {
      const payment = await paymentsApi.record({
        invoiceId: id,
        invoiceNumber: current.number,
        customerName: current.customerName,
        amount: current.amount,
        method,
      })
      payments.setData([...(payments.data ?? []), payment])
      invoice.setData(await invoicesApi.changeStatus(id, 'paid'))
      setIsPaying(false)
      toast.success(`${current.number} is now paid`)
    } catch {
      toast.error(`Could not record the payment for ${current.number}`)
    }
  }

  return (
    <>
      <PageHeader
        title={
          <>
            {current.number}
            <InvoiceStatusBadge status={current.status} />
          </>
        }
        description={`${current.customerName} · Issued ${formatDate(current.issueDate)}`}
        actions={
          <>
            {canSend(current) && (
              <Button
                disabled={isSaving}
                onClick={() => moveTo('sent', `${current.number} sent to ${current.customerName}`)}
              >
                Send invoice
              </Button>
            )}
            {canRecordPayment(current) && (
              <>
                <Button onClick={() => setIsPaying(true)}>Record payment</Button>
                <RecordPaymentDialog
                  invoice={current}
                  open={isPaying}
                  onOpenChange={setIsPaying}
                  onSubmit={recordPayment}
                />
              </>
            )}
            {canVoid(current) && (
              <ConfirmAction
                trigger={<Button variant="outline">Void invoice</Button>}
                title={`Void ${current.number}?`}
                description="The customer will no longer owe this amount. A void invoice cannot be reopened."
                confirmLabel="Void invoice"
                onConfirm={() => moveTo('void', `${current.number} voided`)}
              />
            )}
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
        <Card>
          <CardContent>
            <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3">
              <dt className="text-muted-foreground">Order</dt>
              <dd>
                <Link to={`/orders/${current.orderId}`} className="font-medium hover:underline">
                  {orderNumber({ id: current.orderId })}
                </Link>
              </dd>
              <dt className="text-muted-foreground">Issued</dt>
              <dd>{formatDate(current.issueDate)}</dd>
              <dt className="text-muted-foreground">Due</dt>
              <dd className={current.status === 'overdue' ? 'text-destructive' : undefined}>
                {formatDate(current.dueDate)}
              </dd>
              <dt className="text-muted-foreground">Amount</dt>
              <dd className="font-semibold tabular-nums">{formatMoney(current.amount)}</dd>
            </dl>
          </CardContent>
        </Card>
        <InvoicePayments
          payments={payments.data}
          error={payments.error}
          onRetry={payments.reload}
        />
      </div>
    </>
  )
}
