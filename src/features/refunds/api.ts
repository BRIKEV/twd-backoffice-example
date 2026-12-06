import type { Order } from '@/features/orders/types'
import { getPage, http } from '@/lib/http'
import { listQuery } from '@/lib/list-query'

import { REFUNDS_PAGE_SIZE } from './refund-rules'
import type { Refund, RefundInput, RefundsFilter, RefundStatus } from './types'

export const refundsApi = {
  list: ({ search, status, page }: RefundsFilter, signal?: AbortSignal) =>
    getPage<Refund>(
      `/refunds?${listQuery({
        page,
        limit: REFUNDS_PAGE_SIZE,
        sort: 'requestedAt',
        order: 'desc',
        search,
        filters: { status },
      })}`,
      signal,
    ),
  get: async (id: number, signal?: AbortSignal) =>
    (await http.get<Refund>(`/refunds/${id}`, { signal })).data,
  /** Orders the customer has paid for: json-server ORs a repeated parameter. */
  refundableOrders: async (signal?: AbortSignal) =>
    (await http.get<Order[]>('/orders?status=paid&status=shipped', { signal })).data,
  create: async (input: RefundInput) =>
    (
      await http.post<Refund>('/refunds', {
        ...input,
        status: 'requested',
        requestedAt: new Date().toISOString(),
      })
    ).data,
  changeStatus: async (id: number, status: RefundStatus) =>
    (await http.patch<Refund>(`/refunds/${id}`, { status })).data,
  reject: async (id: number, rejectionNote: string) =>
    (await http.patch<Refund>(`/refunds/${id}`, { status: 'rejected', rejectionNote })).data,
}
