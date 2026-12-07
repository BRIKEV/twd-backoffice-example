import { getPage, http } from '@/lib/http'
import { listQuery } from '@/lib/list-query'

import { TICKETS_PAGE_SIZE } from './ticket-rules'
import type { Assignee, Ticket, TicketMessage, TicketsFilter, TicketStatus } from './types'

export const ticketsApi = {
  list: ({ search, status, priority, assignee, page }: TicketsFilter, signal?: AbortSignal) =>
    getPage<Ticket>(
      `/tickets?${listQuery({
        page,
        limit: TICKETS_PAGE_SIZE,
        sort: 'createdAt',
        order: 'desc',
        search,
        filters: { status, priority, assignee },
      })}`,
      signal,
    ),
  /** Every ticket, newest first, for the board: it shows them all at once. */
  board: async (signal?: AbortSignal) =>
    (await http.get<Ticket[]>('/tickets?_sort=createdAt&_order=desc', { signal })).data,
  get: async (id: number, signal?: AbortSignal) =>
    (await http.get<Ticket>(`/tickets/${id}`, { signal })).data,
  changeStatus: async (id: number, status: TicketStatus) =>
    (await http.patch<Ticket>(`/tickets/${id}`, { status })).data,
  assign: async (id: number, assignee: Assignee | null) =>
    (await http.patch<Ticket>(`/tickets/${id}`, { assignee })).data,
  messages: async (id: number, signal?: AbortSignal) =>
    (
      await http.get<TicketMessage[]>(`/tickets/${id}/messages?_sort=createdAt&_order=asc`, {
        signal,
      })
    ).data,
  reply: async (id: number, body: string) =>
    (
      await http.post<TicketMessage>(`/tickets/${id}/messages`, {
        author: 'You',
        fromCustomer: false,
        body,
        createdAt: new Date().toISOString(),
      })
    ).data,
}
