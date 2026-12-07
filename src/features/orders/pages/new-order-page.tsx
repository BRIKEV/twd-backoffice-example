import { useNavigate } from 'react-router'
import { toast } from 'sonner'

import { PageHeader } from '@/components/page-header'
import { Forbidden } from '@/features/auth/components/forbidden'
import { can } from '@/features/auth/permissions'
import { useUser } from '@/features/auth/session'

import { ordersApi } from '../api'
import { OrderForm } from '../components/order-form'
import { orderNumber } from '../order-rules'
import type { OrderInput } from '../types'

export function NewOrderPage() {
  const user = useUser()
  const navigate = useNavigate()

  const create = async (input: OrderInput) => {
    try {
      const order = await ordersApi.create(input)
      toast.success(`${orderNumber(order)} created`)
      await navigate(`/orders/${order.id}`)
    } catch {
      toast.error('Could not create the order')
    }
  }

  if (!can(user, 'orders:write')) return <Forbidden />

  return (
    <>
      <PageHeader title="New order" description="The order starts as a draft." />
      <OrderForm submitLabel="Create order" onSubmit={create} />
    </>
  )
}
