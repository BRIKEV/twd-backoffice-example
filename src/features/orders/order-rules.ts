import type { Order, OrderLine, OrderStatus } from './types'

export const ORDERS_PAGE_SIZE = 10

export const orderNumber = (order: Pick<Order, 'id'>) => `ORD-${order.id}`

export const lineTotal = (line: OrderLine) => line.quantity * line.unitPrice

export const orderTotal = (order: Pick<Order, 'lines'>) =>
  order.lines.reduce((sum, line) => sum + lineTotal(line), 0)

export const statusLabel: Record<OrderStatus, string> = {
  draft: 'Draft',
  pending: 'Pending',
  paid: 'Paid',
  shipped: 'Shipped',
  cancelled: 'Cancelled',
}

/** The one step forward an order can take from each status, and the button that takes it. */
export const nextStep: Partial<Record<OrderStatus, { status: OrderStatus; action: string }>> = {
  draft: { status: 'pending', action: 'Submit order' },
  pending: { status: 'paid', action: 'Mark as paid' },
  paid: { status: 'shipped', action: 'Mark as shipped' },
}

export const canEdit = (order: Pick<Order, 'status'>) => order.status === 'draft'

export const canCancel = (order: Pick<Order, 'status'>) =>
  order.status !== 'shipped' && order.status !== 'cancelled'
