import { getPage, http } from '@/lib/http'
import { listQuery } from '@/lib/list-query'

import { advance, SHIPMENTS_PAGE_SIZE, type ShipmentStep } from './shipment-rules'
import type { Shipment, ShipmentsFilter } from './types'

export const shipmentsApi = {
  list: ({ search, carrier, status, page }: ShipmentsFilter, signal?: AbortSignal) =>
    getPage<Shipment>(
      `/shipments?${listQuery({
        page,
        limit: SHIPMENTS_PAGE_SIZE,
        sort: 'shippedAt',
        order: 'desc',
        search,
        filters: { carrier, status },
      })}`,
      signal,
    ),
  get: async (id: number, signal?: AbortSignal) =>
    (await http.get<Shipment>(`/shipments/${id}`, { signal })).data,
  /** Takes a step now: the new status and the whole tracking history with the new event. */
  track: async (shipment: Shipment, step: ShipmentStep) =>
    (
      await http.patch<Shipment>(
        `/shipments/${shipment.id}`,
        advance(shipment, step, new Date().toISOString()),
      )
    ).data,
}
