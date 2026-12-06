import type { SupplierStatus } from './types'

export const SUPPLIERS_PAGE_SIZE = 10

export const statusLabel: Record<SupplierStatus, string> = {
  active: 'Active',
  inactive: 'Inactive',
}

/** Suppliers store a boolean; the list filter speaks in statuses. */
export const activeFilter = (status: SupplierStatus | 'all') =>
  status === 'all' ? undefined : String(status === 'active')
