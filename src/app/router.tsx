import { createBrowserRouter, type RouteObject } from 'react-router'

import { HomeRedirect } from '@/features/auth/components/home-redirect'
import { RequireArea } from '@/features/auth/components/require-area'
import { RequireSession } from '@/features/auth/components/require-session'
import { LoginPage } from '@/features/auth/pages/login-page'
import type { Area } from '@/features/auth/permissions'
import { customersRoutes } from '@/features/customers/routes'
import { documentsRoutes } from '@/features/documents/routes'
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

/** The routes of one area, open only to the roles that can see it. */
const area = (name: Area, routes: RouteObject[]): RouteObject => ({
  element: <RequireArea area={name} />,
  children: routes,
})

/** The app's routes, also rendered by the Vitest suite in a memory router. */
export const routes: RouteObject[] = [
  { path: '/login', element: <LoginPage /> },
  {
    element: <RequireSession />,
    children: [
      {
        element: <AppLayout />,
        children: [
          { index: true, element: <HomeRedirect /> },
          area('sales', [...ordersRoutes, ...customersRoutes]),
          area('finance', [
            ...invoicesRoutes,
            ...paymentsRoutes,
            ...refundsRoutes,
            ...documentsRoutes,
          ]),
          area('catalog', [...productsRoutes, ...suppliersRoutes]),
          area('logistics', [...shipmentsRoutes, ...warehousesRoutes]),
          area('support', ticketsRoutes),
          { path: '*', element: <NotFoundPage /> },
        ],
      },
    ],
  },
]

export const router = createBrowserRouter(routes)
