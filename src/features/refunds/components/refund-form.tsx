import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Textarea } from '@/components/ui/textarea'
import { orderNumber, orderTotal } from '@/features/orders/order-rules'
import type { Order } from '@/features/orders/types'
import { formatMoney } from '@/lib/format'
import { useRequest } from '@/lib/use-request'

import { refundsApi } from '../api'
import type { RefundInput } from '../types'

// The amount is checked against the chosen order, so the schema is built from the orders.
const refundSchema = (orders: Order[]) =>
  z
    .object({
      orderId: z.number({ error: 'Choose an order' }),
      amount: z.number({ error: 'Enter an amount' }).positive('Must be more than zero'),
      reason: z.string().trim().min(1, 'Enter a reason'),
    })
    .refine(
      ({ orderId, amount }) => {
        const order = orders.find((o) => o.id === orderId)
        return !order || amount <= orderTotal(order)
      },
      { path: ['amount'], message: 'Cannot be more than the order total' },
    )

type RefundFormValues = z.infer<ReturnType<typeof refundSchema>>

type RefundFormProps = {
  onSubmit: (input: RefundInput) => Promise<unknown>
}

export function RefundForm({ onSubmit }: RefundFormProps) {
  const orders = useRequest((signal) => refundsApi.refundableOrders(signal), [])
  const form = useForm<RefundFormValues>({
    resolver: zodResolver(refundSchema(orders.data ?? [])),
    defaultValues: { reason: '' },
  })
  const orderId = useWatch({ control: form.control, name: 'orderId' })
  const order = orders.data?.find((o) => o.id === orderId)
  const { errors, isSubmitting } = form.formState

  const submit = form.handleSubmit(async (values) => {
    const chosen = orders.data?.find((o) => o.id === values.orderId)
    await onSubmit({ ...values, customerName: chosen?.customerName ?? '' })
  })

  return (
    <form onSubmit={submit} noValidate className="max-w-xl">
      <FieldGroup>
        <Controller
          control={form.control}
          name="orderId"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="refund-order">Order</FieldLabel>
              <Select
                value={field.value === undefined ? '' : String(field.value)}
                onValueChange={(value) => field.onChange(Number(value))}
                disabled={!orders.data}
              >
                <SelectTrigger id="refund-order" aria-invalid={fieldState.invalid}>
                  <SelectValue placeholder={orders.data ? 'Select an order' : 'Loading orders…'} />
                </SelectTrigger>
                <SelectContent>
                  {orders.data?.map((o) => (
                    <SelectItem key={o.id} value={String(o.id)}>
                      {orderNumber(o)} · {o.customerName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!!orders.error && <FieldError>Could not load the orders.</FieldError>}
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        <Field data-invalid={!!errors.amount}>
          <FieldLabel htmlFor="refund-amount">Amount</FieldLabel>
          <Input
            id="refund-amount"
            type="number"
            min={0}
            step="0.01"
            className="w-48"
            aria-invalid={!!errors.amount}
            {...form.register('amount', { valueAsNumber: true })}
          />
          {order && (
            <FieldDescription>Order total {formatMoney(orderTotal(order))}</FieldDescription>
          )}
          <FieldError errors={[errors.amount]} />
        </Field>
        <Field data-invalid={!!errors.reason}>
          <FieldLabel htmlFor="refund-reason">Reason</FieldLabel>
          <Textarea
            id="refund-reason"
            aria-invalid={!!errors.reason}
            {...form.register('reason')}
          />
          <FieldError errors={[errors.reason]} />
        </Field>
        <div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : 'Request refund'}
          </Button>
        </div>
      </FieldGroup>
    </form>
  )
}
