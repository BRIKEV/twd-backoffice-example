import type { RouteObject } from 'react-router'

import { PaymentsPage } from './pages/payments-page'

export const paymentsRoutes: RouteObject[] = [{ path: 'payments', element: <PaymentsPage /> }]
