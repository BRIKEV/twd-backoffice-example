import { createBrowserRouter, Navigate } from 'react-router'

import { customersRoutes } from '@/features/customers/routes'
import { invoicesRoutes } from '@/features/invoices/routes'
import { ordersRoutes } from '@/features/orders/routes'
import { paymentsRoutes } from '@/features/payments/routes'
import { productsRoutes } from '@/features/products/routes'
import { refundsRoutes } from '@/features/refunds/routes'
import { shipmentsRoutes } from '@/features/shipments/routes'
import { suppliersRoutes } from '@/features/suppliers/routes'
import { ticketsRoutes } from '@/features/tickets/routes'
import { warehousesRoutes } from '@/features/warehouses/routes'

import { AppLayout } from './app-layout'
import { NotFoundPage } from './not-found-page'

export const router = createBrowserRouter([
  {
    element: <AppLayout />,
    children: [
      { index: true, element: <Navigate to="/orders" replace /> },
      ...ordersRoutes,
      ...customersRoutes,
      ...invoicesRoutes,
      ...paymentsRoutes,
      ...refundsRoutes,
      ...productsRoutes,
      ...suppliersRoutes,
      ...shipmentsRoutes,
      ...warehousesRoutes,
      ...ticketsRoutes,
      { path: '*', element: <NotFoundPage /> },
    ],
  },
])
