import { getPage, http } from '@/lib/http'
import { listQuery } from '@/lib/list-query'

import { INVOICES_PAGE_SIZE } from './invoice-rules'
import type { Invoice, InvoicesFilter, InvoiceStatus } from './types'

export const invoicesApi = {
  list: ({ search, status, page }: InvoicesFilter, signal?: AbortSignal) =>
    getPage<Invoice>(
      `/invoices?${listQuery({
        page,
        limit: INVOICES_PAGE_SIZE,
        sort: 'issueDate',
        order: 'desc',
        search,
        filters: { status },
      })}`,
      signal,
    ),
  /** Every sent or overdue invoice: json-server ORs a repeated parameter. */
  unpaid: async (signal?: AbortSignal) =>
    (await http.get<Invoice[]>('/invoices?status=sent&status=overdue', { signal })).data,
  get: async (id: number, signal?: AbortSignal) =>
    (await http.get<Invoice>(`/invoices/${id}`, { signal })).data,
  changeStatus: async (id: number, status: InvoiceStatus) =>
    (await http.patch<Invoice>(`/invoices/${id}`, { status })).data,
}
