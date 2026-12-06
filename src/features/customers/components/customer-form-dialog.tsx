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

import type { CustomerInput } from '../types'

const customerSchema = z.object({
  name: z.string().trim().min(1, 'Enter a name'),
  email: z.email('Enter a valid email'),
  company: z.string().trim().min(1, 'Enter a company'),
  phone: z.string().trim().min(1, 'Enter a phone number'),
  city: z.string().trim().min(1, 'Enter a city'),
  country: z.string().trim().min(1, 'Enter a country'),
})

const fields: { name: keyof CustomerInput; label: string; type?: string }[] = [
  { name: 'name', label: 'Name' },
  { name: 'email', label: 'Email', type: 'email' },
  { name: 'company', label: 'Company' },
  { name: 'phone', label: 'Phone', type: 'tel' },
  { name: 'city', label: 'City' },
  { name: 'country', label: 'Country' },
]

const empty: CustomerInput = { name: '', email: '', company: '', phone: '', city: '', country: '' }

type CustomerFormDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description: string
  defaultValues?: CustomerInput
  submitLabel: string
  onSubmit: (input: CustomerInput) => Promise<unknown>
}

export function CustomerFormDialog({ open, onOpenChange, ...formProps }: CustomerFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        {/* Rendered only while open, so every opening starts from the saved values. */}
        <CustomerForm {...formProps} />
      </DialogContent>
    </Dialog>
  )
}

function CustomerForm({
  title,
  description,
  defaultValues,
  submitLabel,
  onSubmit,
}: Omit<CustomerFormDialogProps, 'open' | 'onOpenChange'>) {
  const form = useForm<CustomerInput>({
    resolver: zodResolver(customerSchema),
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
            <FieldLabel htmlFor={`customer-${name}`}>{label}</FieldLabel>
            <Input
              id={`customer-${name}`}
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
