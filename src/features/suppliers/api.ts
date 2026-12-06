import type { Product } from '@/features/products/types'
import { getPage, http } from '@/lib/http'
import { listQuery } from '@/lib/list-query'

import { activeFilter, SUPPLIERS_PAGE_SIZE } from './supplier-rules'
import type { Supplier, SupplierInput, SuppliersFilter } from './types'

export const suppliersApi = {
  list: ({ search, status, page }: SuppliersFilter, signal?: AbortSignal) =>
    getPage<Supplier>(
      `/suppliers?${listQuery({
        page,
        limit: SUPPLIERS_PAGE_SIZE,
        sort: 'name',
        order: 'asc',
        search,
        filters: { active: activeFilter(status) },
      })}`,
      signal,
    ),
  /** Every supplier, by name: the options of the supplier select in the product form. */
  all: async (signal?: AbortSignal) =>
    (await http.get<Supplier[]>('/suppliers?_sort=name&_order=asc', { signal })).data,
  get: async (id: number, signal?: AbortSignal) =>
    (await http.get<Supplier>(`/suppliers/${id}`, { signal })).data,
  create: async (input: SupplierInput) =>
    (await http.post<Supplier>('/suppliers', { ...input, active: true })).data,
  update: async (id: number, input: SupplierInput) =>
    (await http.patch<Supplier>(`/suppliers/${id}`, input)).data,
  setActive: async (id: number, active: boolean) =>
    (await http.patch<Supplier>(`/suppliers/${id}`, { active })).data,
  products: async (id: number, signal?: AbortSignal) =>
    (await http.get<Product[]>(`/products?supplierId=${id}&_sort=name&_order=asc`, { signal }))
      .data,
}
