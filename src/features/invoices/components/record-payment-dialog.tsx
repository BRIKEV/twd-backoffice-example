import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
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
import { PaymentMethodSelect } from '@/features/payments/components/payment-method-select'
import { PAYMENT_METHODS, type PaymentMethod } from '@/features/payments/types'
import { formatMoney } from '@/lib/format'

import type { Invoice } from '../types'

const schema = z.object({ method: z.enum(PAYMENT_METHODS, { error: 'Choose a method' }) })

type RecordPaymentDialogProps = {
  invoice: Invoice
  open: boolean
  onOpenChange: (open: boolean) => void
  onSubmit: (method: PaymentMethod) => Promise<unknown>
}

/** Records the full amount of the invoice: the user only picks how it was paid. */
export function RecordPaymentDialog({
  invoice,
  open,
  onOpenChange,
  onSubmit,
}: RecordPaymentDialogProps) {
  const form = useForm<z.infer<typeof schema>>({ resolver: zodResolver(schema) })
  const submit = form.handleSubmit(({ method }) => onSubmit(method))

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
            <DialogTitle>Record payment for {invoice.number}</DialogTitle>
            <DialogDescription>
              {formatMoney(invoice.amount)} from {invoice.customerName}. The invoice will be marked
              as paid.
            </DialogDescription>
          </DialogHeader>
          <Controller
            control={form.control}
            name="method"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="payment-method">Method</FieldLabel>
                <PaymentMethodSelect
                  id="payment-method"
                  value={field.value}
                  invalid={fieldState.invalid}
                  onChange={field.onChange}
                />
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <DialogFooter>
            <Button type="submit" disabled={form.formState.isSubmitting}>
              {form.formState.isSubmitting ? 'Saving…' : 'Record payment'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  )
}
