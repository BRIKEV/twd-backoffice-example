export const ORDER_STATUSES = ['draft', 'pending', 'paid', 'shipped', 'cancelled'] as const

export type OrderStatus = (typeof ORDER_STATUSES)[number]

export type OrderLine = {
  product: string
  quantity: number
  unitPrice: number
}

export type Order = {
  id: number
  customerId: number
  customerName: string
  status: OrderStatus
  createdAt: string
  lines: OrderLine[]
}

export type OrderNote = {
  id: number
  orderId: number
  author: string
  body: string
  createdAt: string
}

export type OrderInput = Pick<Order, 'customerId' | 'customerName' | 'lines'>

export type OrdersFilter = {
  search: string
  status: OrderStatus | 'all'
  page: number
}
