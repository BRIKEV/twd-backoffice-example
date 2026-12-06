import type { RouteObject } from 'react-router'

import { NewRefundPage } from './pages/new-refund-page'
import { RefundDetailPage } from './pages/refund-detail-page'
import { RefundsPage } from './pages/refunds-page'

export const refundsRoutes: RouteObject[] = [
  { path: 'refunds', element: <RefundsPage /> },
  { path: 'refunds/new', element: <NewRefundPage /> },
  { path: 'refunds/:refundId', element: <RefundDetailPage /> },
]
