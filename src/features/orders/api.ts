import { getPage, http } from '@/lib/http'
import { listQuery } from '@/lib/list-query'

import { ORDERS_PAGE_SIZE } from './order-rules'
import type { Order, OrderInput, OrderNote, OrdersFilter, OrderStatus } from './types'

export const ordersApi = {
  list: ({ search, status, page }: OrdersFilter, signal?: AbortSignal) =>
    getPage<Order>(
      `/orders?${listQuery({
        page,
        limit: ORDERS_PAGE_SIZE,
        sort: 'createdAt',
        order: 'desc',
        search,
        filters: { status },
      })}`,
      signal,
    ),
  get: async (id: number, signal?: AbortSignal) =>
    (await http.get<Order>(`/orders/${id}`, { signal })).data,
  create: async (input: OrderInput) =>
    (
      await http.post<Order>('/orders', {
        ...input,
        status: 'draft',
        createdAt: new Date().toISOString(),
      })
    ).data,
  update: async (id: number, input: OrderInput) =>
    (await http.patch<Order>(`/orders/${id}`, input)).data,
  changeStatus: async (id: number, status: OrderStatus) =>
    (await http.patch<Order>(`/orders/${id}`, { status })).data,
  remove: async (id: number) => {
    await http.delete(`/orders/${id}`)
  },
  notes: async (id: number, signal?: AbortSignal) =>
    (await http.get<OrderNote[]>(`/orders/${id}/notes?_sort=createdAt&_order=asc`, { signal }))
      .data,
  addNote: async (id: number, body: string) =>
    (
      await http.post<OrderNote>(`/orders/${id}/notes`, {
        body,
        author: 'You',
        createdAt: new Date().toISOString(),
      })
    ).data,
}
