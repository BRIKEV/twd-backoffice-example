import type { RouteObject } from 'react-router'

import { DocumentDetailPage } from './pages/document-detail-page'
import { DocumentsPage } from './pages/documents-page'

export const documentsRoutes: RouteObject[] = [
  { path: 'documents', element: <DocumentsPage /> },
  { path: 'documents/:documentId', element: <DocumentDetailPage /> },
]
