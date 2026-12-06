import { zodResolver } from '@hookform/resolvers/zod'
import { Controller, useForm } from 'react-hook-form'
import { z } from 'zod'

import { Button } from '@/components/ui/button'
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'
import { Switch } from '@/components/ui/switch'
import { suppliersApi } from '@/features/suppliers/api'
import { useRequest } from '@/lib/use-request'

import { categoryLabel, SKU_FORMAT } from '../product-rules'
import { PRODUCT_CATEGORIES, type ProductInput } from '../types'

const productSchema = z.object({
  sku: z.string().trim().min(1, 'Enter a SKU').regex(SKU_FORMAT, 'Use the format SKU-123'),
  name: z.string().trim().min(1, 'Enter a name'),
  category: z.enum(PRODUCT_CATEGORIES, { error: 'Choose a category' }),
  price: z.number({ error: 'Enter a price' }).min(0, 'Cannot be negative'),
  stock: z
    .number({ error: 'Enter the stock' })
    .int('Use a whole number')
    .min(0, 'Cannot be negative'),
  supplierId: z.number({ error: 'Choose a supplier' }),
  active: z.boolean(),
})

type ProductFormValues = z.infer<typeof productSchema>

type ProductFormProps = {
  defaultValues?: ProductInput
  submitLabel: string
  onSubmit: (input: ProductInput) => Promise<unknown>
}

export function ProductForm({ defaultValues, submitLabel, onSubmit }: ProductFormProps) {
  const suppliers = useRequest((signal) => suppliersApi.all(signal), [])
  const form = useForm<ProductFormValues>({
    resolver: zodResolver(productSchema),
    defaultValues: defaultValues ?? { sku: '', name: '', active: true },
  })
  const { errors, isSubmitting } = form.formState

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="max-w-3xl">
      <FieldGroup>
        <div className="grid gap-6 sm:grid-cols-2">
          <Field data-invalid={!!errors.sku}>
            <FieldLabel htmlFor="product-sku">SKU</FieldLabel>
            <Input
              id="product-sku"
              placeholder="SKU-123"
              aria-invalid={!!errors.sku}
              {...form.register('sku')}
            />
            <FieldError errors={[errors.sku]} />
          </Field>
          <Field data-invalid={!!errors.name}>
            <FieldLabel htmlFor="product-name">Name</FieldLabel>
            <Input id="product-name" aria-invalid={!!errors.name} {...form.register('name')} />
            <FieldError errors={[errors.name]} />
          </Field>
          <Controller
            control={form.control}
            name="category"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="product-category">Category</FieldLabel>
                <Select value={field.value ?? ''} onValueChange={field.onChange}>
                  <SelectTrigger id="product-category" aria-invalid={fieldState.invalid}>
                    <SelectValue placeholder="Select a category" />
                  </SelectTrigger>
                  <SelectContent>
                    {PRODUCT_CATEGORIES.map((category) => (
                      <SelectItem key={category} value={category}>
                        {categoryLabel[category]}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <Controller
            control={form.control}
            name="supplierId"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="product-supplier">Supplier</FieldLabel>
                <Select
                  value={field.value === undefined ? '' : String(field.value)}
                  onValueChange={(value) => field.onChange(Number(value))}
                  disabled={suppliers.isLoading}
                >
                  <SelectTrigger id="product-supplier" aria-invalid={fieldState.invalid}>
                    <SelectValue
                      placeholder={suppliers.isLoading ? 'Loading suppliers…' : 'Select a supplier'}
                    />
                  </SelectTrigger>
                  <SelectContent>
                    {suppliers.data?.map((supplier) => (
                      <SelectItem key={supplier.id} value={String(supplier.id)}>
                        {supplier.name}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <Field data-invalid={!!errors.price}>
            <FieldLabel htmlFor="product-price">Price</FieldLabel>
            <Input
              id="product-price"
              type="number"
              min={0}
              step="0.01"
              aria-invalid={!!errors.price}
              {...form.register('price', { valueAsNumber: true })}
            />
            <FieldError errors={[errors.price]} />
          </Field>
          <Field data-invalid={!!errors.stock}>
            <FieldLabel htmlFor="product-stock">Stock</FieldLabel>
            <Input
              id="product-stock"
              type="number"
              min={0}
              step="1"
              aria-invalid={!!errors.stock}
              {...form.register('stock', { valueAsNumber: true })}
            />
            <FieldError errors={[errors.stock]} />
          </Field>
        </div>
        <Controller
          control={form.control}
          name="active"
          render={({ field }) => (
            <Field orientation="horizontal">
              <Switch id="product-active" checked={field.value} onCheckedChange={field.onChange} />
              <FieldLabel htmlFor="product-active">Active</FieldLabel>
            </Field>
          )}
        />
        <div>
          <Button type="submit" disabled={isSubmitting}>
            {isSubmitting ? 'Saving…' : submitLabel}
          </Button>
        </div>
      </FieldGroup>
    </form>
  )
}
