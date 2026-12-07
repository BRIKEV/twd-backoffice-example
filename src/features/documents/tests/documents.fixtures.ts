import type { StoredDocument } from '../types'

export const contract: StoredDocument = {
  id: 1,
  name: 'supply-agreement.pdf',
  kind: 'pdf',
  size: 1491,
  url: '/samples/supply-agreement.pdf',
  uploadedBy: 'Ana Torres',
  uploadedAt: '2026-11-02T10:15:00.000Z',
}

export const statement: StoredDocument = {
  id: 2,
  name: 'november-statement.xlsx',
  kind: 'spreadsheet',
  size: 5568,
  url: '/samples/november-statement.xlsx',
  uploadedBy: 'Lena Vogel',
  uploadedAt: '2026-12-01T08:30:00.000Z',
}

export const receipt: StoredDocument = {
  id: 3,
  name: 'courier-receipt.png',
  kind: 'image',
  size: 5612,
  url: '/samples/courier-receipt.png',
  uploadedBy: 'Omar Haddad',
  uploadedAt: '2026-11-26T16:45:00.000Z',
}

/** The query the list sends for page 1 with no filter; tests append `&q=…` and the filters. */
export const LIST_URL = '/api/documents?_page=1&_limit=10&_sort=uploadedAt&_order=desc'
