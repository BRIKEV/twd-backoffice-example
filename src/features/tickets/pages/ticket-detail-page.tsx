import { useState } from 'react'
import { toast } from 'sonner'

import { NotFound } from '@/components/not-found'
import { PageHeader } from '@/components/page-header'
import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { Label } from '@/components/ui/label'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDate } from '@/lib/format'
import { isNotFound } from '@/lib/http'
import { useRequest } from '@/lib/use-request'

import { ticketsApi } from '../api'
import { TicketPriorityBadge, TicketStatusBadge } from '../components/ticket-badges'
import { TicketConversation } from '../components/ticket-conversation'
import { ASSIGNEES, type Assignee, type Ticket, type TicketStatus } from '../types'
import { useTicketId } from '../use-ticket-id'

const UNASSIGNED = 'unassigned'

export function TicketDetailPage() {
  const id = useTicketId()
  const ticket = useRequest((signal) => ticketsApi.get(id, signal), [id])
  const [isSaving, setIsSaving] = useState(false)

  if (ticket.error) {
    if (isNotFound(ticket.error)) {
      return <NotFound thing="Ticket" backTo="/tickets" backLabel="Back to tickets" />
    }
    return <QueryError title="Could not load the ticket" onRetry={ticket.reload} />
  }

  if (!ticket.data) return <Skeleton aria-label="Loading ticket" className="h-96" />

  const current = ticket.data

  const save = async (write: () => Promise<Ticket>, done: string) => {
    setIsSaving(true)
    try {
      ticket.setData(await write())
      toast.success(done)
    } catch {
      toast.error('Could not update the ticket')
    } finally {
      setIsSaving(false)
    }
  }

  const moveTo = (status: TicketStatus, done: string) =>
    save(() => ticketsApi.changeStatus(id, status), done)

  const assign = (value: string) => {
    const assignee = value === UNASSIGNED ? null : (value as Assignee)
    return save(
      () => ticketsApi.assign(id, assignee),
      assignee ? `Assigned to ${assignee}` : 'Ticket unassigned',
    )
  }

  return (
    <>
      <PageHeader
        title={
          <>
            {current.subject}
            <TicketStatusBadge status={current.status} />
          </>
        }
        description={
          <span className="flex flex-wrap items-center gap-2">
            {current.customerName} · {formatDate(current.createdAt)}
            <TicketPriorityBadge priority={current.priority} />
          </span>
        }
        actions={
          <>
            <div className="flex items-center gap-2">
              <Label htmlFor="ticket-assignee">Assignee</Label>
              <Select
                value={current.assignee ?? UNASSIGNED}
                onValueChange={assign}
                disabled={isSaving}
              >
                <SelectTrigger id="ticket-assignee" className="w-36">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value={UNASSIGNED}>Unassigned</SelectItem>
                  {ASSIGNEES.map((assignee) => (
                    <SelectItem key={assignee} value={assignee}>
                      {assignee}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            {current.status === 'closed' ? (
              <Button
                variant="outline"
                disabled={isSaving}
                onClick={() => moveTo('open', 'Ticket reopened')}
              >
                Reopen ticket
              </Button>
            ) : (
              <Button
                variant="outline"
                disabled={isSaving}
                onClick={() => moveTo('closed', 'Ticket closed')}
              >
                Close ticket
              </Button>
            )}
          </>
        }
      />
      <TicketConversation ticket={current} onTicketChange={ticket.setData} />
    </>
  )
}
