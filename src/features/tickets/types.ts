export const TICKET_STATUSES = ['open', 'pending', 'closed'] as const

export type TicketStatus = (typeof TICKET_STATUSES)[number]

export const TICKET_PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const

export type TicketPriority = (typeof TICKET_PRIORITIES)[number]

export const ASSIGNEES = ['Sofia', 'Marco', 'Lena'] as const

export type Assignee = (typeof ASSIGNEES)[number]

export type Ticket = {
  id: number
  subject: string
  customerId: number
  customerName: string
  priority: TicketPriority
  status: TicketStatus
  assignee: Assignee | null
  createdAt: string
}

export type TicketMessage = {
  id: number
  ticketId: number
  author: string
  fromCustomer: boolean
  body: string
  createdAt: string
}

export type TicketsFilter = {
  search: string
  status: TicketStatus | 'all'
  priority: TicketPriority | 'all'
  assignee: Assignee | 'all'
  page: number
}
