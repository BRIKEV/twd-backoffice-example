import { zodResolver } from '@hookform/resolvers/zod'
import { useForm } from 'react-hook-form'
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
import { Field, FieldError, FieldGroup, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

import type { SupplierInput } from '../types'

const supplierSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name'),
  contactName: z.string().trim().min(1, 'Enter a contact name'),
  email: z.email('Enter a valid email'),
  phone: z.string().trim().min(1, 'Enter a phone number'),
  country: z.string().trim().min(1, 'Enter a country'),
})

const fields: { name: keyof SupplierInput; label: string; type?: string }[] = [
  { name: 'name', label: 'Name' },
  { name: 'contactName', label: 'Contact name' },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'phone', label: 'Phone', type: 'tel' },
  { name: 'country', label: 'Country' },
]

const empty: SupplierInput = { name: '', contactName: '', email: '', phone: '', country: '' }

type SupplierFormDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  defaultValues?: SupplierInput
  submitLabel: string
  onSubmit: (input: SupplierInput) => Promise<unknown>
}

export function SupplierFormDialog({ open, onOpenChange, ...formProps }: SupplierFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {/* Rendered only while open, so every opening starts from the saved values. */}
        <SupplierForm {...formProps} />
      </DialogContent>
    </Dialog>
  )
}

function SupplierForm({
  title,
  description,
  defaultValues,
  submitLabel,
  onSubmit,
}: Omit<SupplierFormDialogProps, 'open' | 'onOpenChange'>) {
  const form = useForm<SupplierInput>({
    resolver: zodResolver(supplierSchema),
    defaultValues: defaultValues ?? empty,
  })
  const { errors, isSubmitting } = form.formState

  return (
    <form onSubmit={form.handleSubmit(onSubmit)} noValidate className="grid gap-4">
      <DialogHeader>
        <DialogTitle>{title}</DialogTitle>
        <DialogDescription>{description}</DialogDescription>
      </DialogHeader>
      <FieldGroup className="gap-4">
        {fields.map(({ name, label, type }) => (
          <Field key={name} data-invalid={!!errors[name]}>
            <FieldLabel htmlFor={`supplier-${name}`}>{label}</FieldLabel>
            <Input
              id={`supplier-${name}`}
              type={type ?? 'text'}
              aria-invalid={!!errors[name]}
              {...form.register(name)}
            />
            <FieldError errors={[errors[name]]} />
          </Field>
        ))}
      </FieldGroup>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Cancel
          </Button>
        </DialogClose>
        <Button type="submit" disabled={isSubmitting}>
          {isSubmitting ? 'Saving…' : submitLabel}
        </Button>
      </DialogFooter>
    </form>
  )
}
