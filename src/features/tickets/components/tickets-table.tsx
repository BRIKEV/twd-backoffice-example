import { Link } from 'react-router'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { formatDate } from '@/lib/format'

import { assigneeLabel } from '../ticket-rules'
import type { Ticket } from '../types'
import { TicketPriorityBadge, TicketStatusBadge } from './ticket-badges'

export function TicketsTable({ tickets }: { tickets: Ticket[] }) {
  return (
    <Table aria-label="Tickets">
      <TableHeader>
        <TableRow>
          <TableHead>Subject</TableHead>
          <TableHead>Customer</TableHead>
          <TableHead>Priority</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Assignee</TableHead>
          <TableHead>Created</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {tickets.map((ticket) => (
          <TableRow key={ticket.id}>
            <TableCell className="font-medium">
              <Link to={`/tickets/${ticket.id}`} className="hover:underline">
                {ticket.subject}
              </Link>
            </TableCell>
            <TableCell>{ticket.customerName}</TableCell>
            <TableCell>
              <TicketPriorityBadge priority={ticket.priority} />
            </TableCell>
            <TableCell>
              <TicketStatusBadge status={ticket.status} />
            </TableCell>
            <TableCell className={ticket.assignee ? undefined : 'text-muted-foreground'}>
              {assigneeLabel(ticket)}
            </TableCell>
            <TableCell>{formatDate(ticket.createdAt)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
