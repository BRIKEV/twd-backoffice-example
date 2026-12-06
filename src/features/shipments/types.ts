export const CARRIERS = ['DHL', 'UPS', 'SEUR', 'Correos'] as const

export type Carrier = (typeof CARRIERS)[number]

export const SHIPMENT_STATUSES = ['label_created', 'in_transit', 'delivered', 'returned'] as const

export type ShipmentStatus = (typeof SHIPMENT_STATUSES)[number]

export type ShipmentEvent = {
  status: ShipmentStatus
  location: string
  at: string
}

export type Shipment = {
  id: number
  orderId: number
  customerName: string
  carrier: Carrier
  trackingNumber: string
  status: ShipmentStatus
  shippedAt: string
  events: ShipmentEvent[]
}

export type ShipmentsFilter = {
  search: string
  carrier: Carrier | 'all'
  status: ShipmentStatus | 'all'
  page: number
}
