import { twd } from 'twd-js'

import type { StoredDocument } from '../types'

export * from './documents.fixtures'

export const mockDocuments = (
  documents: StoredDocument[],
  { url = '/api/documents', total = documents.length, status = 200 } = {},
) =>
  twd.mockRequest('getDocuments', {
    method: 'GET',
    url,
    response: status === 200 ? documents : { message: 'Internal Server Error' },
    responseHeaders: { 'X-Total-Count': String(total) },
    status,
  })

export const mockDocument = (document: StoredDocument, status = 200) =>
  twd.mockRequest('getDocument', {
    method: 'GET',
    url: `/api/documents/${document.id}`,
    response: status === 200 ? document : { message: 'Not found' },
    status,
  })

export const mockUpload = (document: StoredDocument, status = 201) =>
  twd.mockRequest('uploadDocument', {
    method: 'POST',
    url: '/api/documents',
    response: status === 201 ? document : { message: 'boom' },
    status,
  })

export const mockDelete = (document: StoredDocument, status = 200) =>
  twd.mockRequest('deleteDocument', {
    method: 'DELETE',
    url: `/api/documents/${document.id}`,
    response: status === 200 ? {} : { message: 'boom' },
    status,
  })
