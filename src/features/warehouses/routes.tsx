import type { RouteObject } from 'react-router'

import { WarehouseDetailPage } from './pages/warehouse-detail-page'
import { WarehousesPage } from './pages/warehouses-page'

export const warehousesRoutes: RouteObject[] = [
  { path: 'warehouses', element: <WarehousesPage /> },
  { path: 'warehouses/:warehouseId', element: <WarehouseDetailPage /> },
]
