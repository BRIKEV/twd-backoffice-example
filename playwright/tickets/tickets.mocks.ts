import type { Page } from '@playwright/test'

import type { Ticket, TicketMessage } from '../../src/features/tickets/types'
import { mockApi } from '../support/api'

export * from '../../src/features/tickets/tests/tickets.fixtures'

export const mockTickets = (
  page: Page,
  tickets: Ticket[],
  { url = '/api/tickets', total = tickets.length, status = 200 } = {},
) =>
  mockApi(page, {
    method: 'GET',
    url,
    response: status === 200 ? tickets : { message: 'Internal Server Error' },
    headers: { 'X-Total-Count': String(total) },
    status,
  })

export const mockTicket = (page: Page, ticket: Ticket, status = 200) =>
  mockApi(page, {
    method: 'GET',
    url: `/api/tickets/${ticket.id}`,
    response: status === 200 ? ticket : { message: 'Not found' },
    status,
  })

export const mockMessages = (page: Page, ticketId: number, response: TicketMessage[]) =>
  mockApi(page, {
    method: 'GET',
    url: `/api/tickets/${ticketId}/messages?_sort=createdAt&_order=asc`,
    response,
  })

export const mockUpdateTicket = (
  page: Page,
  ticket: Ticket,
  changes: Partial<Ticket>,
  status = 200,
) =>
  mockApi(page, {
    method: 'PATCH',
    url: `/api/tickets/${ticket.id}`,
    response: status === 200 ? { ...ticket, ...changes } : { message: 'boom' },
    status,
  })
