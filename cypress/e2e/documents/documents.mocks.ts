import type { StoredDocument } from '../../../src/features/documents/types'
import { mockApi } from '../../support/api'

export * from '../../../src/features/documents/tests/documents.fixtures'

export const mockDocuments = (
  documents: StoredDocument[],
  { url = '/api/documents', total = documents.length, status = 200 } = {},
) =>
  mockApi('getDocuments', {
    method: 'GET',
    url,
    response: status === 200 ? documents : { message: 'Internal Server Error' },
    headers: { 'X-Total-Count': String(total) },
    status,
  })

export const mockDocument = (document: StoredDocument, status = 200) =>
  mockApi('getDocument', {
    method: 'GET',
    url: `/api/documents/${document.id}`,
    response: status === 200 ? document : { message: 'Not found' },
    status,
  })

export const mockUpload = (document: StoredDocument, status = 201) =>
  mockApi('uploadDocument', {
    method: 'POST',
    url: '/api/documents',
    response: status === 201 ? document : { message: 'boom' },
    status,
  })

export const mockDelete = (document: StoredDocument, status = 200) =>
  mockApi('deleteDocument', {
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
 * Serves `file` for the stored file at `url` (e.g. `/samples/supply-agreement.pdf`) instead of
 * the sample in `public/`, under the alias `file`: the Cypress stand-in for swapping the PDF
 * viewer or the spreadsheet reader, since it cannot replace a component or a module inside the
 * running app. A name ending in .pdf or .xlsx is a file in `cypress/fixtures/documents/`; any
 * other text is served as the body, as a file that is not a valid PDF or workbook.
 */
export const serveFile = (url: string, file: string) => {
  const extension = url.split('.').pop() ?? ''
  const isFixture = /\.(pdf|xlsx)$/.test(file)
  return cy
    .intercept(
      { method: 'GET', pathname: url },
      {
        ...(isFixture ? { fixture: `documents/${file},null` } : { body: file }),
        headers: { 'content-type': contentTypes[extension] ?? 'application/octet-stream' },
      },
    )
    .as('file')
}
