import type { RouteObject } from 'react-router'

import { EditOrderPage } from './pages/edit-order-page'
import { NewOrderPage } from './pages/new-order-page'
import { OrderDetailPage } from './pages/order-detail-page'
import { OrdersPage } from './pages/orders-page'

export const ordersRoutes: RouteObject[] = [
  { path: 'orders', element: <OrdersPage /> },
  { path: 'orders/new', element: <NewOrderPage /> },
  { path: 'orders/:orderId', element: <OrderDetailPage /> },
  { path: 'orders/:orderId/edit', element: <EditOrderPage /> },
]
