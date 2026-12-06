import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm, useWatch } from 'react-hook-form'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { useRequest } from '@/lib/use-request'
import { formatNumber } from '@/lib/format'

import { warehousesApi } from '../api'
import type { StockItem, TransferInput, Warehouse } from '../types'

// The most a transfer can move is what the source row holds, so the schema needs the stock.
const transferSchema = (stock: StockItem[]) =>
  z
    .object({
      stockId: z.number({ error: 'Choose a product' }),
      toWarehouseId: z.number({ error: 'Choose a destination' }),
      quantity: z
        .number({ error: 'Enter a quantity' })
        .int('Whole units only')
        .min(1, 'At least 1'),
    })
    .superRefine((values, ctx) => {
      const available = stock.find((item) => item.id === values.stockId)?.quantity ?? 0
      if (values.quantity > available) {
        ctx.addIssue({
          code: 'custom',
          path: ['quantity'],
          message: `Only ${formatNumber(available)} available`,
        })
      }
    })

type TransferFormValues = z.infer<ReturnType<typeof transferSchema>>

type TransferStockDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  source: Warehouse
  stock: StockItem[]
  onSubmit: (input: TransferInput) => Promise<unknown>
}

export function TransferStockDialog({
  open,
  onOpenChange,
  source,
  stock,
  onSubmit,
}: TransferStockDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Transfer stock</DialogTitle>
          <DialogDescription>Move units from {source.name} to another warehouse.</DialogDescription>
        </DialogHeader>
        {/* Mounted only while the dialog is open: the destinations load when it opens. */}
        <TransferForm source={source} stock={stock} onSubmit={onSubmit} />
      </DialogContent>
    </Dialog>
  )
}

function TransferForm({
  source,
  stock,
  onSubmit,
}: Omit<TransferStockDialogProps, 'open' | 'onOpenChange'>) {
  const warehouses = useRequest((signal) => warehousesApi.list(signal), [])
  const destinations = warehouses.data?.filter((warehouse) => warehouse.id !== source.id)
  const form = useForm<TransferFormValues>({
    resolver: zodResolver(transferSchema(stock)),
    defaultValues: { quantity: 1 },
  })
  const stockId = useWatch({ control: form.control, name: 'stockId' })
  const selected = stock.find((item) => item.id === stockId)
  const { errors, isSubmitting } = form.formState

  const submit = form.handleSubmit(async ({ stockId, toWarehouseId, quantity }) => {
    const from = stock.find((item) => item.id === stockId)
    if (from) await onSubmit({ from, toWarehouseId, quantity })
  })

  return (
    <form onSubmit={submit} noValidate>
      <FieldGroup>
        <Controller
          control={form.control}
          name="stockId"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="transfer-product">Product</FieldLabel>
              <Select
                value={field.value === undefined ? '' : String(field.value)}
                onValueChange={(value) => field.onChange(Number(value))}
              >
                <SelectTrigger id="transfer-product" aria-invalid={fieldState.invalid}>
                  <SelectValue placeholder="Select a product" />
                </SelectTrigger>
                <SelectContent>
                  {stock.map((item) => (
                    <SelectItem key={item.id} value={String(item.id)} disabled={item.quantity < 1}>
                      {item.productName}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {selected && (
                <FieldDescription>{formatNumber(selected.quantity)} available</FieldDescription>
              )}
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        <Controller
          control={form.control}
          name="toWarehouseId"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="transfer-destination">Destination</FieldLabel>
              <Select
                value={field.value === undefined ? '' : String(field.value)}
                onValueChange={(value) => field.onChange(Number(value))}
                disabled={!destinations}
              >
                <SelectTrigger id="transfer-destination" aria-invalid={fieldState.invalid}>
                  <SelectValue
                    placeholder={destinations ? 'Select a warehouse' : 'Loading warehouses…'}
                  />
                </SelectTrigger>
                <SelectContent>
                  {destinations?.map((warehouse) => (
                    <SelectItem key={warehouse.id} value={String(warehouse.id)}>
                      {warehouse.name}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
              {!!warehouses.error && (
                <FieldError>
                  Could not load the warehouses.{' '}
                  <Button
                    type="button"
                    variant="link"
                    className="h-auto p-0"
                    onClick={warehouses.reload}
                  >
                    Retry
                  </Button>
                </FieldError>
              )}
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        <Field data-invalid={!!errors.quantity}>
          <FieldLabel htmlFor="transfer-quantity">Quantity</FieldLabel>
          <Input
            id="transfer-quantity"
            type="number"
            min={1}
            max={selected?.quantity}
            aria-invalid={!!errors.quantity}
            {...form.register('quantity', { valueAsNumber: true })}
          />
          <FieldError errors={[errors.quantity]} />
        </Field>
      </FieldGroup>
      <DialogFooter className="mt-6">
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Cancel
          </Button>
        </DialogClose>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Transferring…' : 'Transfer'}
        </Button>
      </DialogFooter>
    </form>
  )
}
