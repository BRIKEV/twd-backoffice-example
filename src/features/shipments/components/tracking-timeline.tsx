import { formatDateTime } from '@/lib/format'

import { statusLabel } from '../shipment-rules'
import type { ShipmentEvent } from '../types'

export function TrackingTimeline({ events }: { events: ShipmentEvent[] }) {
  return (
    <ol aria-label="Tracking history" className="space-y-4 border-l pl-6">
      {events.map((event, index) => (
        <li key={index} className="relative">
          <span className="absolute top-1.5 -left-[1.85rem] size-2.5 rounded-full bg-primary" />
          <p className="font-medium">{statusLabel[event.status]}</p>
          <p className="text-sm text-muted-foreground">
            {event.location} · {formatDateTime(event.at)}
          </p>
        </li>
      ))}
    </ol>
  )
}
