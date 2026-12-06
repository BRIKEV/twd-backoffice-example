import { Link } from 'react-router'

import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from '@/components/ui/table'
import { orderNumber } from '@/features/orders/order-rules'
import { formatDate } from '@/lib/format'

import type { Shipment } from '../types'
import { ShipmentStatusBadge } from './shipment-status-badge'

export function ShipmentsTable({ shipments }: { shipments: Shipment[] }) {
  return (
    <Table aria-label="Shipments">
      <TableHeader>
        <TableRow>
          <TableHead>Tracking number</TableHead>
          <TableHead>Order</TableHead>
          <TableHead>Customer</TableHead>
          <TableHead>Carrier</TableHead>
          <TableHead>Status</TableHead>
          <TableHead>Shipped</TableHead>
        </TableRow>
      </TableHeader>
      <TableBody>
        {shipments.map((shipment) => (
          <TableRow key={shipment.id}>
            <TableCell className="font-medium">
              <Link to={`/shipments/${shipment.id}`} className="hover:underline">
                {shipment.trackingNumber}
              </Link>
            </TableCell>
            <TableCell>
              <Link to={`/orders/${shipment.orderId}`} className="hover:underline">
                {orderNumber({ id: shipment.orderId })}
              </Link>
            </TableCell>
            <TableCell>{shipment.customerName}</TableCell>
            <TableCell>{shipment.carrier}</TableCell>
            <TableCell>
              <ShipmentStatusBadge status={shipment.status} />
            </TableCell>
            <TableCell>{formatDate(shipment.shippedAt)}</TableCell>
          </TableRow>
        ))}
      </TableBody>
    </Table>
  )
}
