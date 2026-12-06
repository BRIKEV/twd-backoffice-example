import { getPage, http } from '@/lib/http'
import { listQuery } from '@/lib/list-query'

import { newReference, PAYMENTS_PAGE_SIZE } from './payment-rules'
import type { Payment, PaymentInput, PaymentsFilter } from './types'

export const paymentsApi = {
  list: ({ search, method, status, page }: PaymentsFilter, signal?: AbortSignal) =>
    getPage<Payment>(
      `/payments?${listQuery({
        page,
        limit: PAYMENTS_PAGE_SIZE,
        sort: 'paidAt',
        order: 'desc',
        search,
        filters: { method, status },
      })}`,
      signal,
    ),
  forInvoice: async (invoiceId: number, signal?: AbortSignal) =>
    (await http.get<Payment[]>(`/payments?invoiceId=${invoiceId}`, { signal })).data,
  record: async (input: PaymentInput) =>
    (
      await http.post<Payment>('/payments', {
        ...input,
        status: 'completed',
        paidAt: new Date().toISOString(),
        reference: newReference(),
      })
    ).data,
}
