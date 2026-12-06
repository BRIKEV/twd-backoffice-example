import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'

import { NotFound } from '@/components/not-found'
import { PageHeader } from '@/components/page-header'
import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { orderNumber } from '@/features/orders/order-rules'
import { formatDate, formatMoney } from '@/lib/format'
import { isNotFound } from '@/lib/http'
import { useRequest } from '@/lib/use-request'

import { refundsApi } from '../api'
import { RefundStatusBadge } from '../components/refund-status-badge'
import { RejectRefundDialog } from '../components/reject-refund-dialog'
import { canDecide, canMarkRefunded, refundNumber } from '../refund-rules'
import type { Refund } from '../types'
import { useRefundId } from '../use-refund-id'

export function RefundDetailPage() {
  const id = useRefundId()
  const refund = useRequest((signal) => refundsApi.get(id, signal), [id])
  const [isSaving, setIsSaving] = useState(false)
  const [isRejecting, setIsRejecting] = useState(false)

  if (refund.error) {
    if (isNotFound(refund.error)) {
      return <NotFound thing="Refund" backTo="/refunds" backLabel="Back to refunds" />
    }
    return <QueryError title="Could not load the refund" onRetry={refund.reload} />
  }

  if (!refund.data) return <Skeleton aria-label="Loading refund" className="h-96" />

  const current = refund.data
  const number = refundNumber(current)

  // Every action is one PATCH; the server answers with the updated refund.
  const save = async (change: () => Promise<Refund>, done: string) => {
    setIsSaving(true)
    try {
      refund.setData(await change())
      toast.success(done)
      return true
    } catch {
      toast.error(`Could not update ${number}`)
      return false
    } finally {
      setIsSaving(false)
    }
  }

  const reject = async (note: string) => {
    if (await save(() => refundsApi.reject(id, note), `${number} rejected`)) setIsRejecting(false)
  }

  return (
    <>
      <PageHeader
        title={
          <>
            {number}
            <RefundStatusBadge status={current.status} />
          </>
        }
        description={`${current.customerName} · Requested ${formatDate(current.requestedAt)}`}
        actions={
          <>
            {canDecide(current) && (
              <>
                <Button
                  disabled={isSaving}
                  onClick={() =>
                    save(() => refundsApi.changeStatus(id, 'approved'), `${number} approved`)
                  }
                >
                  Approve
                </Button>
                <Button variant="outline" disabled={isSaving} onClick={() => setIsRejecting(true)}>
                  Reject
                </Button>
                <RejectRefundDialog
                  title={`Reject ${number}?`}
                  open={isRejecting}
                  onOpenChange={setIsRejecting}
                  onSubmit={reject}
                />
              </>
            )}
            {canMarkRefunded(current) && (
              <Button
                disabled={isSaving}
                onClick={() =>
                  save(() => refundsApi.changeStatus(id, 'refunded'), `${number} refunded`)
                }
              >
                Mark as refunded
              </Button>
            )}
          </>
        }
      />
      <Card className="max-w-2xl">
        <CardContent>
          <dl className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-3">
            <dt className="text-muted-foreground">Order</dt>
            <dd>
              <Link to={`/orders/${current.orderId}`} className="font-medium hover:underline">
                {orderNumber({ id: current.orderId })}
              </Link>
            </dd>
            <dt className="text-muted-foreground">Amount</dt>
            <dd className="font-semibold tabular-nums">{formatMoney(current.amount)}</dd>
            <dt className="text-muted-foreground">Reason</dt>
            <dd>{current.reason}</dd>
            {current.rejectionNote && (
              <>
                <dt className="text-muted-foreground">Rejection note</dt>
                <dd>{current.rejectionNote}</dd>
              </>
            )}
          </dl>
        </CardContent>
      </Card>
    </>
  )
}
