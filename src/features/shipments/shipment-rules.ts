import type { Shipment, ShipmentEvent, ShipmentStatus } from './types'

export const SHIPMENTS_PAGE_SIZE = 10

export const statusLabel: Record<ShipmentStatus, string> = {
  label_created: 'Label created',
  in_transit: 'In transit',
  delivered: 'Delivered',
  returned: 'Returned',
}

export type ShipmentStep = { status: ShipmentStatus; action: string; location: string }

/** The moves a shipment can make from each status, the button that makes each one and where it happens. */
export const nextSteps: Record<ShipmentStatus, ShipmentStep[]> = {
  label_created: [{ status: 'in_transit', action: 'Mark in transit', location: 'Zaragoza hub' }],
  in_transit: [
    { status: 'delivered', action: 'Mark delivered', location: 'Customer address' },
    { status: 'returned', action: 'Mark returned', location: 'Madrid warehouse' },
  ],
  delivered: [],
  returned: [],
}

/** The change a step makes: the new status and the tracking history with the new event at the end. */
export const advance = (
  shipment: Pick<Shipment, 'events'>,
  step: ShipmentStep,
  at: string,
): Pick<Shipment, 'status' | 'events'> => {
  const event: ShipmentEvent = { status: step.status, location: step.location, at }
  return { status: step.status, events: [...shipment.events, event] }
}

// Tracking events happen several times a day, so the timeline shows the time too (UTC, like formatDate).
