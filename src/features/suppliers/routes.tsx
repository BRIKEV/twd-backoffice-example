import type { RouteObject } from 'react-router'

import { SupplierDetailPage } from './pages/supplier-detail-page'
import { SuppliersPage } from './pages/suppliers-page'

export const suppliersRoutes: RouteObject[] = [
  { path: 'suppliers', element: <SuppliersPage /> },
  { path: 'suppliers/:supplierId', element: <SupplierDetailPage /> },
]
