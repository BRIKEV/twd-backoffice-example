import { zodResolver } from '@hookform/resolvers/zod'
import { PlusIcon } from 'lucide-react'
import { useState } from 'react'
import { Controller, useForm } from 'react-hook-form'
import { toast } from 'sonner'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from '@/components/ui/dialog'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { invoicesApi } from '@/features/invoices/api'
import type { Invoice } from '@/features/invoices/types'
import { formatMoney } from '@/lib/format'
import { useRequest } from '@/lib/use-request'

import { paymentsApi } from '../api'
import { PAYMENT_METHODS } from '../types'
import { PaymentMethodSelect } from './payment-method-select'

// The amount is checked against the chosen invoice, so the schema is built from the open invoices.
const paymentSchema = (invoices: Invoice[]) =>
  z
    .object({
      invoiceId: z.number({ error: 'Choose an invoice' }),
      amount: z.number({ error: 'Enter an amount' }).positive('Must be more than zero'),
      method: z.enum(PAYMENT_METHODS, { error: 'Choose a method' }),
    })
    .refine(
      ({ invoiceId, amount }) => {
        const invoice = invoices.find((i) => i.id === invoiceId)
        return !invoice || amount <= invoice.amount
      },
      { path: ['amount'], message: 'Cannot be more than the invoice amount' },
    )

type PaymentFormValues = z.infer<ReturnType<typeof paymentSchema>>

function RecordPaymentForm({ onRecorded }: { onRecorded: () => void }) {
  const invoices = useRequest((signal) => invoicesApi.unpaid(signal), [])
  const form = useForm<PaymentFormValues>({
    resolver: zodResolver(paymentSchema(invoices.data ?? [])),
  })
  const { errors, isSubmitting } = form.formState

  const submit = form.handleSubmit(async ({ invoiceId, amount, method }) => {
    const invoice = invoices.data?.find((i) => i.id === invoiceId)
    if (!invoice) return
    try {
      const payment = await paymentsApi.record({
        invoiceId,
        invoiceNumber: invoice.number,
        customerName: invoice.customerName,
        amount,
        method,
      })
      // A partial payment leaves the invoice open.
      if (amount >= invoice.amount) await invoicesApi.changeStatus(invoiceId, 'paid')
      toast.success(`Payment ${payment.reference} recorded`)
      onRecorded()
    } catch {
      toast.error(`Could not record the payment for ${invoice.number}`)
    }
  })

  return (
    <form onSubmit={submit} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>Record payment</DialogTitle>
        <DialogDescription>Money received for a sent or overdue invoice.</DialogDescription>
      </DialogHeader>
      <FieldGroup>
        <Controller
          control={form.control}
          name="invoiceId"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="payment-invoice">Invoice</FieldLabel>
              <Select
                value={field.value === undefined ? '' : String(field.value)}
                onValueChange={(value) => {
                  const invoice = invoices.data?.find((i) => i.id === Number(value))
                  field.onChange(Number(value))
                  if (invoice) form.setValue('amount', invoice.amount)
                }}
                disabled={!invoices.data}
              >
                <SelectTrigger id="payment-invoice" aria-invalid={fieldState.invalid}>
                  <SelectValue
                    placeholder={invoices.data ? 'Select an invoice' : 'Loading invoices…'}
                  />
                </SelectTrigger>
                <SelectContent>
                  {invoices.data?.map((invoice) => (
                    <SelectItem key={invoice.id} value={String(invoice.id)}>
                      {invoice.number} · {invoice.customerName} · {formatMoney(invoice.amount)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!!invoices.error && <FieldError>Could not load the open invoices.</FieldError>}
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        <Field data-invalid={!!errors.amount}>
          <FieldLabel htmlFor="payment-amount">Amount</FieldLabel>
          <Input
            id="payment-amount"
            type="number"
            min={0}
            step="0.01"
            aria-invalid={!!errors.amount}
            {...form.register('amount', { valueAsNumber: true })}
          />
          <FieldError errors={[errors.amount]} />
        </Field>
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
      </FieldGroup>
      <DialogFooter>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : 'Record payment'}
        </Button>
      </DialogFooter>
    </form>
  )
}

/** The form mounts with the dialog, so the open invoices load each time it opens. */
export function RecordPaymentDialog({ onRecorded }: { onRecorded: () => void }) {
  const [open, setOpen] = useState(false)

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogTrigger asChild>
        <Button>
          <PlusIcon />
          Record payment
        </Button>
      </DialogTrigger>
      <DialogContent>
        <RecordPaymentForm
          onRecorded={() => {
            setOpen(false)
            onRecorded()
          }}
        />
      </DialogContent>
    </Dialog>
  )
}
