import type { Customer, CustomerStatus } from './types'

export const CUSTOMERS_PAGE_SIZE = 10

export const statusLabel: Record<CustomerStatus, string> = {
  active: 'Active',
  inactive: 'Inactive',
}

/** The status the Activate/Deactivate button moves a customer to, and its label. */
export const toggleStatus = (customer: Pick<Customer, 'status'>) =>
  customer.status === 'active'
    ? { status: 'inactive' as const, action: 'Deactivate', done: 'deactivated' }
    : { status: 'active' as const, action: 'Activate', done: 'activated' }
