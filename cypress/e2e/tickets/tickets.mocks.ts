import type { Ticket, TicketMessage } from '../../../src/features/tickets/types'
import { mockApi } from '../../support/api'

export * from '../../../src/features/tickets/tests/tickets.fixtures'

export const mockTickets = (
  tickets: Ticket[],
  { url = '/api/tickets', total = tickets.length, status = 200 } = {},
) =>
  mockApi('getTickets', {
    method: 'GET',
    url,
    response: status === 200 ? tickets : { message: 'Internal Server Error' },
    headers: { 'X-Total-Count': String(total) },
    status,
  })

export const mockTicket = (ticket: Ticket, status = 200) =>
  mockApi('getTicket', {
    method: 'GET',
    url: `/api/tickets/${ticket.id}`,
    response: status === 200 ? ticket : { message: 'Not found' },
    status,
  })

export const mockMessages = (ticketId: number, response: TicketMessage[]) =>
  mockApi('getMessages', {
    method: 'GET',
    url: `/api/tickets/${ticketId}/messages?_sort=createdAt&_order=asc`,
    response,
  })

export const mockUpdateTicket = (ticket: Ticket, changes: Partial<Ticket>, status = 200) =>
  mockApi('updateTicket', {
    method: 'PATCH',
    url: `/api/tickets/${ticket.id}`,
    response: status === 200 ? { ...ticket, ...changes } : { message: 'boom' },
    status,
  })
