import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'

import { http, HttpResponse } from 'msw'

import type { StoredDocument } from '@/features/documents/types'

import { mockApi, server } from '../support/api'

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

const contentTypes: Record<string, string> = {
  pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
}

/**
 * Serves the sample file in `public/` for a document's URL (e.g. `/samples/supply-agreement.pdf`):
 * there is no dev server in jsdom, so a test that runs the real viewer or reader serves it with MSW.
 */
export const serveSample = (url: string) => {
  const bytes = new Uint8Array(readFileSync(resolve('public', `.${url}`)))
  const extension = url.split('.').pop() ?? ''
  server.use(
    http.get(`*${url}`, () =>
      HttpResponse.arrayBuffer(bytes.buffer, {
        headers: { 'Content-Type': contentTypes[extension] ?? 'application/octet-stream' },
      }),
    ),
  )
}
