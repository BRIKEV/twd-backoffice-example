import type { RouteObject } from 'react-router'

import { ShipmentDetailPage } from './pages/shipment-detail-page'
import { ShipmentsPage } from './pages/shipments-page'

export const shipmentsRoutes: RouteObject[] = [
  { path: 'shipments', element: <ShipmentsPage /> },
  { path: 'shipments/:shipmentId', element: <ShipmentDetailPage /> },
]
