import {
  DndContext,
  KeyboardSensor,
  PointerSensor,
  rectIntersection,
  useDraggable,
  useDroppable,
  useSensor,
  useSensors,
  type Announcements,
  type DragEndEvent,
  type KeyboardCoordinateGetter,
} from '@dnd-kit/core'
import { GripVerticalIcon } from 'lucide-react'
import { Link } from 'react-router'

import { Button } from '@/components/ui/button'
import { cn } from '@/lib/utils'

import { assigneeLabel, boardColumns, statusLabel } from '../ticket-rules'
import { TICKET_STATUSES, type Ticket, type TicketStatus } from '../types'
import { TicketPriorityBadge } from './ticket-badges'

type TicketBoardProps = {
  tickets: Ticket[]
  onMove: (ticket: Ticket, status: TicketStatus) => void
}

const isStatus = (id: unknown): id is TicketStatus => TICKET_STATUSES.some((s) => s === id)

const ticketOf = (data: { current?: Record<string, unknown> }) => data.current?.ticket as Ticket

/**
 * With the keyboard the arrows jump from column to column, instead of moving the card a few
 * pixels at a time as dnd-kit does by default.
 */
const jumpBetweenColumns: KeyboardCoordinateGetter = (event, { currentCoordinates, context }) => {
  const step = { ArrowRight: 1, ArrowLeft: -1 }[event.code]
  if (!step || !context.collisionRect) return undefined
  event.preventDefault()
  const columns = [...context.droppableRects.values()].sort((a, b) => a.left - b.left)
  const center = context.collisionRect.left + context.collisionRect.width / 2
  const current = columns.findIndex((column) => center >= column.left && center <= column.right)
  const target = columns[current + step]
  if (current === -1 || !target) return currentCoordinates
  return { x: currentCoordinates.x + target.left - columns[current].left, y: currentCoordinates.y }
}

const announcements: Announcements = {
  onDragStart: ({ active }) => `Picked up "${ticketOf(active.data).subject}".`,
  onDragOver: ({ active, over }) =>
    isStatus(over?.id)
      ? `"${ticketOf(active.data).subject}" is over ${statusLabel[over.id]}.`
      : `"${ticketOf(active.data).subject}" is not over a column.`,
  onDragEnd: ({ active, over }) =>
    isStatus(over?.id)
      ? `"${ticketOf(active.data).subject}" was dropped in ${statusLabel[over.id]}.`
      : `"${ticketOf(active.data).subject}" was dropped outside the board.`,
  onDragCancel: ({ active }) => `Moving "${ticketOf(active.data).subject}" was cancelled.`,
}

const screenReaderInstructions = {
  draggable:
    'To move a ticket, press space or enter, choose a column with the left and right arrows, ' +
    'then press space or enter again. Press escape to cancel.',
}

/** Tickets in one column per status; dragging a card to another column changes its status. */
export function TicketBoard({ tickets, onMove }: TicketBoardProps) {
  const sensors = useSensors(
    // A few pixels before a drag starts, so a click on the card's link stays a click.
    useSensor(PointerSensor, { activationConstraint: { distance: 5 } }),
    useSensor(KeyboardSensor, { coordinateGetter: jumpBetweenColumns }),
  )

  const handleDragEnd = ({ active, over }: DragEndEvent) => {
    const ticket = ticketOf(active.data)
    if (isStatus(over?.id) && over.id !== ticket.status) onMove(ticket, over.id)
  }

  return (
    <DndContext
      sensors={sensors}
      collisionDetection={rectIntersection}
      onDragEnd={handleDragEnd}
      accessibility={{ announcements, screenReaderInstructions }}
    >
      <div className="grid gap-4 md:grid-cols-3">
        {boardColumns(tickets).map((column) => (
          <BoardColumn key={column.status} status={column.status} tickets={column.tickets} />
        ))}
      </div>
    </DndContext>
  )
}

function BoardColumn({ status, tickets }: { status: TicketStatus; tickets: Ticket[] }) {
  const { setNodeRef, isOver } = useDroppable({ id: status })
  const headingId = `board-column-${status}`

  return (
    <section
      ref={setNodeRef}
      aria-labelledby={headingId}
      className={cn(
        'flex min-h-96 flex-col gap-3 rounded-lg border bg-muted/40 p-3 transition-colors',
        isOver && 'border-primary bg-primary/5',
      )}
    >
      <header className="flex items-center justify-between px-1">
        <h2 id={headingId} className="font-medium">
          {statusLabel[status]}
        </h2>
        <span className="text-sm text-muted-foreground" aria-label={`${tickets.length} tickets`}>
          {tickets.length}
        </span>
      </header>
      {tickets.length === 0 && (
        <p className="px-1 py-6 text-center text-sm text-muted-foreground">No tickets</p>
      )}
      {tickets.map((ticket) => (
        <BoardCard key={ticket.id} ticket={ticket} />
      ))}
    </section>
  )
}

function BoardCard({ ticket }: { ticket: Ticket }) {
  const { attributes, listeners, setNodeRef, transform, isDragging } = useDraggable({
    id: ticket.id,
    data: { ticket },
  })

  return (
    <article
      ref={setNodeRef}
      aria-label={ticket.subject}
      style={transform ? { transform: `translate3d(${transform.x}px, ${transform.y}px, 0)` } : {}}
      className={cn(
        'flex gap-2 rounded-md border bg-card p-3 shadow-xs',
        isDragging && 'relative z-10 shadow-lg ring-2 ring-primary',
      )}
    >
      <Button
        variant="ghost"
        size="icon-sm"
        className="cursor-grab touch-none text-muted-foreground"
        aria-label={`Move "${ticket.subject}"`}
        {...attributes}
        {...listeners}
      >
        <GripVerticalIcon />
      </Button>
      <div className="min-w-0 flex-1 space-y-2">
        <Link to={`/tickets/${ticket.id}`} className="block font-medium hover:underline">
          {ticket.subject}
        </Link>
        <p className="text-sm text-muted-foreground">{ticket.customerName}</p>
        <div className="flex items-center justify-between gap-2">
          <TicketPriorityBadge priority={ticket.priority} />
          <span className="text-xs text-muted-foreground">{assigneeLabel(ticket)}</span>
        </div>
      </div>
    </article>
  )
}
