import { TICKET_STATUSES, type Ticket, type TicketPriority, type TicketStatus } from './types'

export const TICKETS_PAGE_SIZE = 10

export const statusLabel: Record<TicketStatus, string> = {
  open: 'Open',
  pending: 'Pending',
  closed: 'Closed',
}

export const priorityLabel: Record<TicketPriority, string> = {
  low: 'Low',
  medium: 'Medium',
  high: 'High',
  urgent: 'Urgent',
}

export const assigneeLabel = (ticket: Pick<Ticket, 'assignee'>) => ticket.assignee ?? 'Unassigned'

export const canReply = (ticket: Pick<Ticket, 'status'>) => ticket.status !== 'closed'

/** Answering an open ticket puts the ball in the customer's court: it becomes pending. */
export const statusAfterReply = (ticket: Pick<Ticket, 'status'>): TicketStatus | undefined =>
  ticket.status === 'open' ? 'pending' : undefined

/** The board's columns, one per status, in the order a ticket goes through them. */
export const boardColumns = (tickets: Ticket[]) =>
  TICKET_STATUSES.map((status) => ({
    status,
    tickets: tickets.filter((ticket) => ticket.status === status),
  }))
