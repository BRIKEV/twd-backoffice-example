import type { Ticket, TicketMessage } from '@/features/tickets/types'

import { mockApi } from '../support/api'

export * from '@/features/tickets/tests/tickets.fixtures'

export const mockTickets = (
  tickets: Ticket[],
  { url = '/api/tickets', total = tickets.length, status = 200 } = {},
) =>
  mockApi({
    method: 'GET',
    url,
    response: status === 200 ? tickets : { message: 'Internal Server Error' },
    headers: { 'X-Total-Count': String(total) },
    status,
  })

export const mockTicket = (ticket: Ticket, status = 200) =>
  mockApi({
    method: 'GET',
    url: `/api/tickets/${ticket.id}`,
    response: status === 200 ? ticket : { message: 'Not found' },
    status,
  })

export const mockMessages = (ticketId: number, response: TicketMessage[]) =>
  mockApi({
    method: 'GET',
    url: `/api/tickets/${ticketId}/messages?_sort=createdAt&_order=asc`,
    response,
  })

export const mockUpdateTicket = (ticket: Ticket, changes: Partial<Ticket>, status = 200) =>
  mockApi({
    method: 'PATCH',
    url: `/api/tickets/${ticket.id}`,
    response: status === 200 ? { ...ticket, ...changes } : { message: 'boom' },
    status,
  })
