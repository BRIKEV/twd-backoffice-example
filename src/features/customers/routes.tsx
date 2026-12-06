import type { RouteObject } from 'react-router'

import { CustomerDetailPage } from './pages/customer-detail-page'
import { CustomersPage } from './pages/customers-page'

export const customersRoutes: RouteObject[] = [
  { path: 'customers', element: <CustomersPage /> },
  { path: 'customers/:customerId', element: <CustomerDetailPage /> },
]
