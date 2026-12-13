import { http, passthrough } from 'msw'

import type { StoredDocument } from '@/features/documents/types'

import { mockApi, worker } from '../support/api'

export * from '@/features/documents/tests/documents.fixtures'

export const mockDocuments = (
  documents: StoredDocument[],
  { url = '/api/documents', total = documents.length, status = 200 } = {},
) =>
  mockApi({
    method: 'GET',
    url,
    response: status === 200 ? documents : { message: 'Internal Server Error' },
    headers: { 'X-Total-Count': String(total) },
    status,
  })

export const mockDocument = (document: StoredDocument, status = 200) =>
  mockApi({
    method: 'GET',
    url: `/api/documents/${document.id}`,
    response: status === 200 ? document : { message: 'Not found' },
    status,
  })

export const mockUpload = (document: StoredDocument, status = 201) =>
  mockApi({
    method: 'POST',
    url: '/api/documents',
    response: status === 201 ? document : { message: 'boom' },
    status,
  })

export const mockDelete = (document: StoredDocument, status = 200) =>
  mockApi({
    method: 'DELETE',
    url: `/api/documents/${document.id}`,
    response: status === 200 ? {} : { message: 'boom' },
    status,
  })

/**
 * Lets the browser load the sample file in `public/` for a document's URL (e.g.
 * `/samples/supply-agreement.pdf`) from Vitest's dev server, as the app does: every other request
 * a test did not mock fails.
 */
export const serveSample = (url: string) => {
  worker.use(http.get(`*${url}`, () => passthrough()))
}
