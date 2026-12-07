import { Link, useNavigate } from 'react-router'
import { toast } from 'sonner'

import { PageHeader } from '@/components/page-header'
import { Forbidden } from '@/features/auth/components/forbidden'
import { can } from '@/features/auth/permissions'
import { useUser } from '@/features/auth/session'
import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useRequest } from '@/lib/use-request'

import { ordersApi } from '../api'
import { OrderForm } from '../components/order-form'
import { canEdit, orderNumber } from '../order-rules'
import type { OrderInput } from '../types'
import { useOrderId } from '../use-order-id'

export function EditOrderPage() {
  const user = useUser()
  const id = useOrderId()
  const navigate = useNavigate()
  const order = useRequest((signal) => ordersApi.get(id, signal), [id])

  if (!can(user, 'orders:write')) return <Forbidden />

  if (order.error) return <QueryError title="Could not load the order" onRetry={order.reload} />
  if (!order.data) return <Skeleton aria-label="Loading order" className="h-96" />

  const number = orderNumber(order.data)

  if (!canEdit(order.data)) {
    return (
      <div className="space-y-4">
        <h1 className="text-2xl font-semibold">{number} can no longer be edited</h1>
        <p className="text-muted-foreground">Only draft orders can be changed.</p>
        <Button asChild variant="outline">
          <Link to={`/orders/${id}`}>Back to {number}</Link>
        </Button>
      </div>
    )
  }

  const save = async (input: OrderInput) => {
    try {
      await ordersApi.update(id, input)
      toast.success(`${number} saved`)
      await navigate(`/orders/${id}`)
    } catch {
      toast.error(`Could not save ${number}`)
    }
  }

  const { customerId, customerName, lines } = order.data

  return (
    <>
      <PageHeader title={`Edit ${number}`} />
      <OrderForm
        defaultValues={{ customerId, customerName, lines }}
        submitLabel="Save changes"
        onSubmit={save}
      />
    </>
  )
}
