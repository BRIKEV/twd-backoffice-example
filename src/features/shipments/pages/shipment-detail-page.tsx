import { useState } from 'react'
import { Link } from 'react-router'
import { toast } from 'sonner'

import { PageHeader } from '@/components/page-header'
import { NotFound } from '@/components/not-found'
import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { orderNumber } from '@/features/orders/order-rules'
import { formatDate } from '@/lib/format'
import { isNotFound } from '@/lib/http'
import { useRequest } from '@/lib/use-request'

import { shipmentsApi } from '../api'
import { ShipmentStatusBadge } from '../components/shipment-status-badge'
import { TrackingTimeline } from '../components/tracking-timeline'
import { nextSteps, statusLabel, type ShipmentStep } from '../shipment-rules'
import { useShipmentId } from '../use-shipment-id'

export function ShipmentDetailPage() {
  const id = useShipmentId()
  const shipment = useRequest((signal) => shipmentsApi.get(id, signal), [id])
  const [isSaving, setIsSaving] = useState(false)

  if (shipment.error) {
    if (isNotFound(shipment.error)) {
      return (
        <NotFound
          thing="Shipment"
          description="Check the link or look it up in the list."
          backTo="/shipments"
          backLabel="Back to shipments"
        />
      )
    }
    return <QueryError title="Could not load the shipment" onRetry={shipment.reload} />
  }

  if (!shipment.data) return <Skeleton aria-label="Loading shipment" className="h-96" />

  const current = shipment.data

  const move = async (step: ShipmentStep) => {
    setIsSaving(true)
    try {
      shipment.setData(await shipmentsApi.track(current, step))
      toast.success(`${current.trackingNumber} is now ${statusLabel[step.status].toLowerCase()}`)
    } catch {
      toast.error(`Could not update ${current.trackingNumber}`)
    } finally {
      setIsSaving(false)
    }
  }

  return (
    <>
      <PageHeader
        title={
          <>
            {current.trackingNumber}
            <ShipmentStatusBadge status={current.status} />
          </>
        }
        description={`${current.carrier} · ${current.customerName}`}
        actions={nextSteps[current.status].map((step) => (
          <Button
            key={step.status}
            variant={step.status === 'returned' ? 'outline' : 'default'}
            disabled={isSaving}
            onClick={() => move(step)}
          >
            {step.action}
          </Button>
        ))}
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Details</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <dl aria-label="Shipment details" className="grid grid-cols-[auto_1fr] gap-x-6 gap-y-2">
              <dt className="text-muted-foreground">Order</dt>
              <dd>
                <Link to={`/orders/${current.orderId}`} className="hover:underline">
                  {orderNumber({ id: current.orderId })}
                </Link>
              </dd>
              <dt className="text-muted-foreground">Customer</dt>
              <dd>{current.customerName}</dd>
              <dt className="text-muted-foreground">Carrier</dt>
              <dd>{current.carrier}</dd>
              <dt className="text-muted-foreground">Shipped</dt>
              <dd>{formatDate(current.shippedAt)}</dd>
            </dl>
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle>
              <h2>Tracking</h2>
            </CardTitle>
          </CardHeader>
          <CardContent>
            <TrackingTimeline events={current.events} />
          </CardContent>
        </Card>
      </div>
    </>
  )
}
