import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'

import { EmptyState } from '@/components/empty-state'
import { PageHeader } from '@/components/page-header'
import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useRequest } from '@/lib/use-request'

import { ticketsApi } from '../api'
import { TicketBoard } from '../components/ticket-board'
import { statusLabel } from '../ticket-rules'
import type { Ticket, TicketStatus } from '../types'

export function TicketBoardPage() {
  const board = useRequest((signal) => ticketsApi.board(signal), [])
  // Moves not confirmed by a reload: the card goes to its new column before the server answers.
  const [moves, setMoves] = useState<Record<number, TicketStatus>>({})

  const tickets = board.data?.map((ticket) =>
    moves[ticket.id] ? { ...ticket, status: moves[ticket.id] } : ticket,
  )

  const move = async (ticket: Ticket, status: TicketStatus) => {
    setMoves((current) => ({ ...current, [ticket.id]: status }))
    try {
      await ticketsApi.changeStatus(ticket.id, status)
    } catch {
      setMoves((current) => ({ ...current, [ticket.id]: ticket.status }))
      toast.error(`Could not move "${ticket.subject}" to ${statusLabel[status]}`)
    }
  }

  return (
    <>
      <PageHeader
        title="Ticket board"
        description="Drag a ticket to another column to change its status."
        actions={
          <Button variant="outline" asChild>
            <Link to="/tickets">List view</Link>
          </Button>
        }
      />
      {board.isLoading && <Skeleton aria-label="Loading tickets" className="h-96" />}
      {!!board.error && <QueryError title="Could not load tickets" onRetry={board.reload} />}
      {tickets?.length === 0 && <EmptyState title="No tickets yet" />}
      {tickets && tickets.length > 0 && <TicketBoard tickets={tickets} onMove={move} />}
    </>
  )
}
