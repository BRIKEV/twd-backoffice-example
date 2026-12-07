import { twd } from 'twd-js'

import type { Shipment } from '../types'

export * from './shipments.fixtures'

export const mockShipments = (
  shipments: Shipment[],
  { url = '/api/shipments', total = shipments.length, status = 200 } = {},
) =>
  twd.mockRequest('getShipments', {
    method: 'GET',
    url,
    response: status === 200 ? shipments : { message: 'Internal Server Error' },
    responseHeaders: { 'X-Total-Count': String(total) },
    status,
  })

export const mockShipment = (shipment: Shipment, status = 200) =>
  twd.mockRequest('getShipment', {
    method: 'GET',
    url: `/api/shipments/${shipment.id}`,
    response: status === 200 ? shipment : { message: 'Not found' },
    status,
  })
