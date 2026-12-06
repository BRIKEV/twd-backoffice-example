export const SUPPLIER_STATUSES = ['active', 'inactive'] as const

export type SupplierStatus = (typeof SUPPLIER_STATUSES)[number]

export type Supplier = {
  id: number
  name: string
  contactName: string
  email: string
  phone: string
  country: string
  active: boolean
}

export type SupplierInput = Pick<Supplier, 'name' | 'contactName' | 'email' | 'phone' | 'country'>

export type SuppliersFilter = {
  search: string
  status: SupplierStatus | 'all'
  page: number
}
