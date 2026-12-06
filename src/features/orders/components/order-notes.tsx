import { useState, type FormEvent } from 'react'

import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Skeleton } from '@/components/ui/skeleton'
import { Textarea } from '@/components/ui/textarea'
import { formatDate } from '@/lib/format'
import { useRequest } from '@/lib/use-request'

import { ordersApi } from '../api'

export function OrderNotes({ orderId }: { orderId: number }) {
  const notes = useRequest((signal) => ordersApi.notes(orderId, signal), [orderId])
  const [body, setBody] = useState('')
  const [isAdding, setIsAdding] = useState(false)
  const [addFailed, setAddFailed] = useState(false)

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    setIsAdding(true)
    setAddFailed(false)
    try {
      const note = await ordersApi.addNote(orderId, body.trim())
      notes.setData([...(notes.data ?? []), note])
      setBody('')
    } catch {
      setAddFailed(true)
    } finally {
      setIsAdding(false)
    }
  }

  return (
    <Card>
      <CardHeader>
        <CardTitle>
          <h2>Notes</h2>
        </CardTitle>
      </CardHeader>
      <CardContent className="space-y-4">
        {notes.isLoading && !notes.data && <Skeleton aria-label="Loading notes" className="h-12" />}
        {!!notes.error && <QueryError title="Could not load notes" onRetry={notes.reload} />}
        {notes.data?.length === 0 && <p className="text-muted-foreground">No notes yet.</p>}
        {notes.data && notes.data.length > 0 && (
          <ul aria-label="Notes" className="space-y-3">
            {notes.data.map((note) => (
              <li key={note.id} className="rounded-md border p-3">
                <p>{note.body}</p>
                <p className="mt-1 text-xs text-muted-foreground">
                  {note.author} · {formatDate(note.createdAt)}
                </p>
              </li>
            ))}
          </ul>
        )}
        <form onSubmit={submit} className="space-y-2">
          <Field data-invalid={addFailed}>
            <FieldLabel htmlFor="new-note">Add a note</FieldLabel>
            <Textarea
              id="new-note"
              value={body}
              onChange={(event) => setBody(event.target.value)}
            />
            {addFailed && <FieldError>Could not add the note. Try again.</FieldError>}
          </Field>
          <Button type="submit" size="sm" disabled={isAdding || !body.trim()}>
            {isAdding ? 'Adding…' : 'Add note'}
          </Button>
        </form>
      </CardContent>
    </Card>
  )
}
