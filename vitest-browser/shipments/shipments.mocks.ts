import type { Shipment } from '@/features/shipments/types'

import { mockApi } from '../support/api'

export * from '@/features/shipments/tests/shipments.fixtures'

export const mockShipments = (
  shipments: Shipment[],
  { url = '/api/shipments', total = shipments.length, status = 200 } = {},
) =>
  mockApi({
    method: 'GET',
    url,
    response: status === 200 ? shipments : { message: 'Internal Server Error' },
    headers: { 'X-Total-Count': String(total) },
    status,
  })

export const mockShipment = (shipment: Shipment, status = 200) =>
  mockApi({
    method: 'GET',
    url: `/api/shipments/${shipment.id}`,
    response: status === 200 ? shipment : { message: 'Not found' },
    status,
  })
