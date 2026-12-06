import type { Ticket, TicketPriority, TicketStatus } from './types'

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
