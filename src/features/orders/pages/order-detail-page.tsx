import { PencilIcon } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'

import { ConfirmAction } from '@/components/confirm-action'
import { NotFound } from '@/components/not-found'
import { PageHeader } from '@/components/page-header'
import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate } from '@/lib/format'
import { can } from '@/features/auth/permissions'
import { useUser } from '@/features/auth/session'
import { isNotFound } from '@/lib/http'
import { useRequest } from '@/lib/use-request'

import { ordersApi } from '../api'
import { OrderLinesTable } from '../components/order-lines-table'
import { OrderNotes } from '../components/order-notes'
import { OrderStatusBadge } from '../components/order-status-badge'
import { canCancel, canEdit, nextStep, orderNumber } from '../order-rules'
import type { OrderStatus } from '../types'
import { useOrderId } from '../use-order-id'

export function OrderDetailPage() {
  const user = useUser()
  const id = useOrderId()
  const navigate = useNavigate()
  const order = useRequest((signal) => ordersApi.get(id, signal), [id])
  const [isSaving, setIsSaving] = useState(false)

  if (order.error) {
    if (isNotFound(order.error)) {
      return <NotFound thing="Order" backTo="/orders" backLabel="Back to orders" />
    }
    return <QueryError title="Could not load the order" onRetry={order.reload} />
  }

  if (!order.data) return <Skeleton aria-label="Loading order" className="h-96" />

  const current = order.data
  const number = orderNumber(current)
  const canWrite = can(user, 'orders:write')
  const step = canWrite ? nextStep[current.status] : undefined

  const moveTo = async (status: OrderStatus, done: string) => {
    setIsSaving(true)
    try {
      order.setData(await ordersApi.changeStatus(id, status))
      toast.success(done)
    } catch {
      toast.error(`Could not update ${number}`)
    } finally {
      setIsSaving(false)
    }
  }

  const remove = async () => {
    try {
      await ordersApi.remove(id)
      toast.success(`${number} deleted`)
      await navigate('/orders')
    } catch {
      toast.error(`Could not delete ${number}`)
    }
  }

  return (
    <>
      <PageHeader
        title={
          <>
            {number}
            <OrderStatusBadge status={current.status} />
          </>
        }
        description={`${current.customerName} · ${formatDate(current.createdAt)}`}
        actions={
          <>
            {step && (
              <Button
                disabled={isSaving}
                onClick={() => moveTo(step.status, `${number} is now ${step.status}`)}
              >
                {step.action}
              </Button>
            )}
            {canWrite && canEdit(current) && (
              <Button asChild variant="outline">
                <Link to={`/orders/${id}/edit`}>
                  <PencilIcon />
                  Edit
                </Link>
              </Button>
            )}
            {canWrite && canCancel(current) && (
              <ConfirmAction
                trigger={<Button variant="outline">Cancel order</Button>}
                title={`Cancel ${number}?`}
                description="The customer will not be charged and the order cannot be reopened."
                confirmLabel="Cancel order"
                onConfirm={() => moveTo('cancelled', `${number} cancelled`)}
              />
            )}
            {can(user, 'orders:delete') && canEdit(current) && (
              <ConfirmAction
                trigger={<Button variant="destructive">Delete</Button>}
                title={`Delete ${number}?`}
                description="This removes the draft for good."
                confirmLabel="Delete order"
                onConfirm={remove}
              />
            )}
          </>
        }
      />
      <div className="grid gap-6 lg:grid-cols-[2fr_1fr]">
        <Card>
          <CardContent>
            <OrderLinesTable order={current} />
          </CardContent>
        </Card>
        <OrderNotes orderId={id} />
      </div>
    </>
  )
}
