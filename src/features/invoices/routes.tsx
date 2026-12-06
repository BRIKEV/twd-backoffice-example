import type { RouteObject } from 'react-router'

import { InvoiceDetailPage } from './pages/invoice-detail-page'
import { InvoicesPage } from './pages/invoices-page'

export const invoicesRoutes: RouteObject[] = [
  { path: 'invoices', element: <InvoicesPage /> },
  { path: 'invoices/:invoiceId', element: <InvoiceDetailPage /> },
]
