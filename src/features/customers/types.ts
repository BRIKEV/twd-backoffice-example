export const CUSTOMER_STATUSES = ['active', 'inactive'] as const

export type CustomerStatus = (typeof CUSTOMER_STATUSES)[number]

export type Customer = {
  id: number
  name: string
  email: string
  company: string
  phone: string
  city: string
  country: string
  status: CustomerStatus
  createdAt: string
}

export type CustomerInput = Pick<
  Customer,
  'name' | 'email' | 'company' | 'phone' | 'city' | 'country'
>

export type CustomersFilter = {
  search: string
  status: CustomerStatus | 'all'
  page: number
}
