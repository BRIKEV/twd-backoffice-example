import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldError, FieldLabel } from '@/components/ui/field'
import { Textarea } from '@/components/ui/textarea'

const schema = z.object({
  rejectionNote: z.string().trim().min(1, 'Explain why the refund is rejected'),
})

type RejectRefundDialogProps = {
  title: string
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (rejectionNote: string) => Promise<unknown>
}

export function RejectRefundDialog({
  title,
  open,
  onOpenChange,
  onSubmit,
}: RejectRefundDialogProps) {
  const form = useForm<z.infer<typeof schema>>({
    resolver: zodResolver(schema),
    defaultValues: { rejectionNote: '' },
  })
  const { errors, isSubmitting } = form.formState
  const submit = form.handleSubmit(({ rejectionNote }) => onSubmit(rejectionNote))

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) form.reset()
        onOpenChange(next)
      }}
    >
      <DialogContent>
        <form onSubmit={submit} noValidate className="grid gap-4">
          <DialogHeader>
            <DialogTitle>{title}</DialogTitle>
            <DialogDescription>The customer will see this note.</DialogDescription>
          </DialogHeader>
          <Field data-invalid={!!errors.rejectionNote}>
            <FieldLabel htmlFor="rejection-note">Rejection note</FieldLabel>
            <Textarea
              id="rejection-note"
              aria-invalid={!!errors.rejectionNote}
              {...form.register('rejectionNote')}
            />
            <FieldError errors={[errors.rejectionNote]} />
          </Field>
          <DialogFooter>
            <Button type="submit" variant="destructive" disabled={isSubmitting}>
              {isSubmitting ? 'Saving…' : 'Reject refund'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
