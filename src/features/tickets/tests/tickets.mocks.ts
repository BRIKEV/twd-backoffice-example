import { twd } from 'twd-js'

import type { Ticket, TicketMessage } from '../types'

export const openTicket: Ticket = {
  id: 1,
  subject: 'Invoice shows the wrong address',
  customerId: 1,
  customerName: 'Ada Lovelace',
  priority: 'medium',
  status: 'open',
  assignee: null,
  createdAt: '2026-11-10T09:10:00.000Z',
}

export const urgentTicket: Ticket = {
  id: 2,
  subject: 'Where is my order?',
  customerId: 2,
  customerName: 'Grace Hopper',
  priority: 'urgent',
  status: 'pending',
  assignee: 'Sofia',
  createdAt: '2026-11-11T09:13:00.000Z',
}

export const closedTicket: Ticket = {
  id: 3,
  subject: 'Refund for a broken chair',
  customerId: 3,
  customerName: 'Margaret Hamilton',
  priority: 'low',
  status: 'closed',
  assignee: 'Marco',
  createdAt: '2026-11-05T15:00:00.000Z',
}

export const conversation: TicketMessage[] = [
  {
    id: 1,
    ticketId: 1,
    author: 'Ada Lovelace',
    fromCustomer: true,
    body: 'Invoice shows the wrong address. Can you help me?',
    createdAt: '2026-11-10T09:10:00.000Z',
  },
  {
    id: 2,
    ticketId: 1,
    author: 'Sofia',
    fromCustomer: false,
    body: 'Thanks for reaching out, we are looking into it.',
    createdAt: '2026-11-10T11:00:00.000Z',
  },
]

/** The query the list sends for page 1 with no filter; tests append `&q=…` and the filters. */
export const LIST_URL = '/api/tickets?_page=1&_limit=10&_sort=createdAt&_order=desc'

export const mockTickets = (
  tickets: Ticket[],
  { url = '/api/tickets', total = tickets.length, status = 200 } = {},
) =>
  twd.mockRequest('getTickets', {
    method: 'GET',
    url,
    response: status === 200 ? tickets : { message: 'Internal Server Error' },
    responseHeaders: { 'X-Total-Count': String(total) },
    status,
  })

export const mockTicket = (ticket: Ticket, status = 200) =>
  twd.mockRequest('getTicket', {
    method: 'GET',
    url: `/api/tickets/${ticket.id}`,
    response: status === 200 ? ticket : { message: 'Not found' },
    status,
  })

export const mockMessages = (ticketId: number, response: TicketMessage[]) =>
  twd.mockRequest('getMessages', {
    method: 'GET',
    url: `/api/tickets/${ticketId}/messages?_sort=createdAt&_order=asc`,
    response,
  })

export const mockUpdateTicket = (ticket: Ticket, changes: Partial<Ticket>, status = 200) =>
  twd.mockRequest('updateTicket', {
    method: 'PATCH',
    url: `/api/tickets/${ticket.id}`,
    response: status === 200 ? { ...ticket, ...changes } : { message: 'boom' },
    status,
  })

/** The query the board sends: every ticket, newest first. */
export const BOARD_URL = '/api/tickets?_sort=createdAt&_order=desc'
