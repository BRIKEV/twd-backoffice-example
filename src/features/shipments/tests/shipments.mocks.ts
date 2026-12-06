import { twd } from 'twd-js'

import type { Shipment } from '../types'

export const labelCreated: Shipment = {
  id: 1,
  orderId: 1001,
  customerName: 'Margaret Hamilton',
  carrier: 'DHL',
  trackingNumber: 'DHL8800000',
  status: 'label_created',
  shippedAt: '2026-01-27T09:00:00.000Z',
  events: [
    { status: 'label_created', location: 'Madrid warehouse', at: '2026-01-27T09:00:00.000Z' },
  ],
}

export const inTransit: Shipment = {
  id: 3,
  orderId: 1004,
  customerName: 'Grace Hopper',
  carrier: 'SEUR',
  trackingNumber: 'SEU8801826',
  status: 'in_transit',
  shippedAt: '2026-01-15T09:00:00.000Z',
  events: [
    { status: 'label_created', location: 'Madrid warehouse', at: '2026-01-15T09:00:00.000Z' },
    { status: 'in_transit', location: 'Zaragoza hub', at: '2026-01-15T20:00:00.000Z' },
  ],
}

export const delivered: Shipment = {
  id: 2,
  orderId: 1003,
  customerName: 'Ada Lovelace',
  carrier: 'UPS',
  trackingNumber: 'UPS8800913',
  status: 'delivered',
  shippedAt: '2026-01-02T09:00:00.000Z',
  events: [
    { status: 'label_created', location: 'Madrid warehouse', at: '2026-01-02T09:00:00.000Z' },
    { status: 'in_transit', location: 'Zaragoza hub', at: '2026-01-02T20:00:00.000Z' },
    { status: 'delivered', location: 'Customer address', at: '2026-01-02T23:30:00.000Z' },
  ],
}

/** The query the list sends for page 1 with no filter; tests append `&q=…`, `&carrier=…` or `&status=…`. */
export const LIST_URL = '/api/shipments?_page=1&_limit=10&_sort=shippedAt&_order=desc'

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
