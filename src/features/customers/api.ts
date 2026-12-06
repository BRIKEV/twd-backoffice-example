import type { Order } from '@/features/orders/types'
import { getPage, http } from '@/lib/http'
import { listQuery } from '@/lib/list-query'

import { CUSTOMERS_PAGE_SIZE } from './customer-rules'
import type { Customer, CustomerInput, CustomersFilter, CustomerStatus } from './types'

export const customersApi = {
  /** Every customer, by name: the options of the customer select in the order form. */
  list: async (signal?: AbortSignal) =>
    (await http.get<Customer[]>('/customers?_sort=name&_order=asc', { signal })).data,
  page: ({ search, status, page }: CustomersFilter, signal?: AbortSignal) =>
    getPage<Customer>(
      `/customers?${listQuery({
        page,
        limit: CUSTOMERS_PAGE_SIZE,
        sort: 'name',
        order: 'asc',
        search,
        filters: { status },
      })}`,
      signal,
    ),
  get: async (id: number, signal?: AbortSignal) =>
    (await http.get<Customer>(`/customers/${id}`, { signal })).data,
  create: async (input: CustomerInput) =>
    (
      await http.post<Customer>('/customers', {
        ...input,
        status: 'active',
        createdAt: new Date().toISOString(),
      })
    ).data,
  update: async (id: number, input: CustomerInput) =>
    (await http.patch<Customer>(`/customers/${id}`, input)).data,
  changeStatus: async (id: number, status: CustomerStatus) =>
    (await http.patch<Customer>(`/customers/${id}`, { status })).data,
  orders: async (id: number, signal?: AbortSignal) =>
    (
      await http.get<Order[]>(`/orders?customerId=${id}&_sort=createdAt&_order=desc`, {
        signal,
      })
    ).data,
}
