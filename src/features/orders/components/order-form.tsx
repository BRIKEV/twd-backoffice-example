import { zodResolver } from '@hookform/resolvers/zod'
import { PlusIcon, Trash2Icon } from 'lucide-react'
import { Controller, useFieldArray, useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
  FieldLegend,
  FieldSet,
} from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { customersApi } from '@/features/customers/api'
import { formatMoney } from '@/lib/format'
import { useRequest } from '@/lib/use-request'

import { orderTotal } from '../order-rules'
import type { OrderInput } from '../types'

const orderSchema = z.object({
  customerId: z.number({ error: 'Choose a customer' }),
  lines: z
    .array(
      z.object({
        product: z.string().trim().min(1, 'Enter a product'),
        quantity: z.number({ error: 'Enter a quantity' }).int().min(1, 'At least 1'),
        unitPrice: z.number({ error: 'Enter a price' }).min(0, 'Cannot be negative'),
      }),
    )
    .min(1, 'Add at least one line'),
})

type OrderFormValues = z.infer<typeof orderSchema>

const emptyLine = { product: '', quantity: 1, unitPrice: 0 }

type OrderFormProps = {
  defaultValues?: OrderInput
  submitLabel: string
  onSubmit: (input: OrderInput) => Promise<unknown>
}

export function OrderForm({ defaultValues, submitLabel, onSubmit }: OrderFormProps) {
  const customers = useRequest((signal) => customersApi.list(signal), [])
  const form = useForm<OrderFormValues>({
    resolver: zodResolver(orderSchema),
    defaultValues: defaultValues ?? { lines: [emptyLine] },
  })
  const lines = useFieldArray({ control: form.control, name: 'lines' })
  const watchedLines = useWatch({ control: form.control, name: 'lines' }) ?? []
  const total = orderTotal({
    lines: watchedLines.map((line) => ({
      product: line.product,
      quantity: Number.isFinite(line.quantity) ? line.quantity : 0,
      unitPrice: Number.isFinite(line.unitPrice) ? line.unitPrice : 0,
    })),
  })
  const { errors, isSubmitting } = form.formState

  const submit = form.handleSubmit(async (values) => {
    const customer = customers.data?.find((c) => c.id === values.customerId)
    await onSubmit({ ...values, customerName: customer?.name ?? defaultValues?.customerName ?? '' })
  })

  return (
    <form onSubmit={submit} noValidate className="max-w-3xl">
      <FieldGroup>
        <Controller
          control={form.control}
          name="customerId"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="customer">Customer</FieldLabel>
              <Select
                value={field.value === undefined ? '' : String(field.value)}
                onValueChange={(value) => field.onChange(Number(value))}
                disabled={customers.isLoading}
              >
                <SelectTrigger id="customer" aria-invalid={fieldState.invalid} className="w-72">
                  <SelectValue
                    placeholder={customers.isLoading ? 'Loading customers…' : 'Select a customer'}
                  />
                </SelectTrigger>
                <SelectContent>
                  {customers.data?.map((customer) => (
                    <SelectItem key={customer.id} value={String(customer.id)}>
                      {customer.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />

        <FieldSet>
          <FieldLegend>Lines</FieldLegend>
          {lines.fields.map((line, index) => {
            const lineErrors = errors.lines?.[index]
            const position = index + 1
            return (
              <div
                key={line.id}
                role="group"
                aria-label={`Line ${position}`}
                className="grid grid-cols-[1fr_7rem_8rem_auto] items-start gap-3"
              >
                <Field data-invalid={!!lineErrors?.product}>
                  <FieldLabel htmlFor={`line-${index}-product`}>Product</FieldLabel>
                  <Input
                    id={`line-${index}-product`}
                    aria-invalid={!!lineErrors?.product}
                    {...form.register(`lines.${index}.product`)}
                  />
                  <FieldError errors={[lineErrors?.product]} />
                </Field>
                <Field data-invalid={!!lineErrors?.quantity}>
                  <FieldLabel htmlFor={`line-${index}-quantity`}>Quantity</FieldLabel>
                  <Input
                    id={`line-${index}-quantity`}
                    type="number"
                    min={1}
                    aria-invalid={!!lineErrors?.quantity}
                    {...form.register(`lines.${index}.quantity`, { valueAsNumber: true })}
                  />
                  <FieldError errors={[lineErrors?.quantity]} />
                </Field>
                <Field data-invalid={!!lineErrors?.unitPrice}>
                  <FieldLabel htmlFor={`line-${index}-price`}>Unit price</FieldLabel>
                  <Input
                    id={`line-${index}-price`}
                    type="number"
                    min={0}
                    step="0.01"
                    aria-invalid={!!lineErrors?.unitPrice}
                    {...form.register(`lines.${index}.unitPrice`, { valueAsNumber: true })}
                  />
                  <FieldError errors={[lineErrors?.unitPrice]} />
                </Field>
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  className="mt-6"
                  aria-label={`Remove line ${position}`}
                  disabled={lines.fields.length === 1}
                  onClick={() => lines.remove(index)}
                >
                  <Trash2Icon />
                </Button>
              </div>
            )
          })}
          <FieldError errors={[errors.lines?.root ?? errors.lines]} />
          <div className="flex items-center justify-between">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={() => lines.append(emptyLine)}
            >
              <PlusIcon />
              Add line
            </Button>
            <p className="text-sm">
              Total <output className="font-semibold tabular-nums">{formatMoney(total)}</output>
            </p>
          </div>
        </FieldSet>

        <div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : submitLabel}
          </Button>
        </div>
      </FieldGroup>
    </form>
  )
}
