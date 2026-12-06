import { useState, type FormEvent } from 'react'
import { toast } from 'sonner'

import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { cn } from '@/lib/utils'
import { formatDate } from '@/lib/format'
import { useRequest } from '@/lib/use-request'

import { ticketsApi } from '../api'
import { canReply, statusAfterReply } from '../ticket-rules'
import type { Ticket } from '../types'

type TicketConversationProps = {
  ticket: Ticket
  /** Called with the ticket as the server returns it after a reply changed its status. */
  onTicketChange: (ticket: Ticket) => void
}

export function TicketConversation({ ticket, onTicketChange }: TicketConversationProps) {
  const messages = useRequest((signal) => ticketsApi.messages(ticket.id, signal), [ticket.id])
  const [body, setBody] = useState('')
  const [isSending, setIsSending] = useState(false)
  const [sendFailed, setSendFailed] = useState(false)
  const isOpenForReplies = canReply(ticket)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setIsSending(true)
    setSendFailed(false)
    try {
      const message = await ticketsApi.reply(ticket.id, body.trim())
      messages.setData([...(messages.data ?? []), message])
      setBody('')
      toast.success('Reply sent')
    } catch {
      setSendFailed(true)
      setIsSending(false)
      return
    }
    const nextStatus = statusAfterReply(ticket)
    try {
      if (nextStatus) onTicketChange(await ticketsApi.changeStatus(ticket.id, nextStatus))
    } catch {
      toast.error('The reply was sent but the ticket status could not be updated')
    } finally {
      setIsSending(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Conversation</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-6">
        {messages.isLoading && !messages.data && (
          <Skeleton aria-label="Loading conversation" className="h-24" />
        )}
        {!!messages.error && (
          <QueryError title="Could not load the conversation" onRetry={messages.reload} />
        )}
        {messages.data?.length === 0 && <p className="text-muted-foreground">No messages yet.</p>}
        {messages.data && messages.data.length > 0 && (
          <ol aria-label="Conversation" className="space-y-3">
            {messages.data.map((message) => {
              const role = message.fromCustomer ? 'Customer' : 'Agent'
              return (
                <li
                  key={message.id}
                  aria-label={`${role} message from ${message.author}`}
                  className={cn(
                    'max-w-[80%] rounded-lg border p-3',
                    message.fromCustomer
                      ? 'mr-auto bg-muted'
                      : 'ml-auto border-primary/30 bg-primary/5',
                  )}
                >
                  <p className="mb-1 text-xs font-medium text-muted-foreground">
                    {role} · {message.author} · {formatDate(message.createdAt)}
                  </p>
                  <p className="whitespace-pre-line">{message.body}</p>
                </li>
              )
            })}
          </ol>
        )}
        <form onSubmit={submit} className="space-y-2">
          <Field data-invalid={sendFailed} data-disabled={!isOpenForReplies}>
            <FieldLabel htmlFor="ticket-reply">Reply</FieldLabel>
            <Textarea
              id="ticket-reply"
              value={body}
              disabled={!isOpenForReplies}
              onChange={(event) => setBody(event.target.value)}
            />
            {!isOpenForReplies && <FieldDescription>Reopen the ticket to reply.</FieldDescription>}
            {sendFailed && <FieldError>Could not send the reply. Try again.</FieldError>}
          </Field>
          <Button type="submit" size="sm" disabled={!isOpenForReplies || isSending || !body.trim()}>
            {isSending ? 'Sending…' : 'Send reply'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
