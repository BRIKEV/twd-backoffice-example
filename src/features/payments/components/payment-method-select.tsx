import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select'

import { methodLabel } from '../payment-rules'
import { PAYMENT_METHODS, type PaymentMethod } from '../types'

type PaymentMethodSelectProps = {
  id: string
  value: PaymentMethod | undefined
  invalid: boolean
  onChange: (method: PaymentMethod) => void
}

/** The method picker of every "Record payment" form; label it with a FieldLabel for `id`. */
export function PaymentMethodSelect({ id, value, invalid, onChange }: PaymentMethodSelectProps) {
  return (
    <Select value={value ?? ''} onValueChange={(method) => onChange(method as PaymentMethod)}>
      <SelectTrigger id={id} aria-invalid={invalid} className="w-full">
        <SelectValue placeholder="Select a method" />
      </SelectTrigger>
      <SelectContent>
        {PAYMENT_METHODS.map((method) => (
          <SelectItem key={method} value={method}>
            {methodLabel[method]}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  )
}
