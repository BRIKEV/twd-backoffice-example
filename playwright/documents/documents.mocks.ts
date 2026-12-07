import { readFileSync } from 'node:fs'

import type { Page } from '@playwright/test'

import type { StoredDocument } from '../../src/features/documents/types'
import { mockApi } from '../support/api'

export * from '../../src/features/documents/tests/documents.fixtures'

export const mockDocuments = (
  page: Page,
  documents: StoredDocument[],
  { url = '/api/documents', total = documents.length, status = 200 } = {},
) =>
  mockApi(page, {
    method: 'GET',
    url,
    response: status === 200 ? documents : { message: 'Internal Server Error' },
    headers: { 'X-Total-Count': String(total) },
    status,
  })

export const mockDocument = (page: Page, document: StoredDocument, status = 200) =>
  mockApi(page, {
    method: 'GET',
    url: `/api/documents/${document.id}`,
    response: status === 200 ? document : { message: 'Not found' },
    status,
  })

export const mockUpload = (page: Page, document: StoredDocument, status = 201) =>
  mockApi(page, {
    method: 'POST',
    url: '/api/documents',
    response: status === 201 ? document : { message: 'boom' },
    status,
  })

export const mockDelete = (page: Page, document: StoredDocument, status = 200) =>
  mockApi(page, {
    method: 'DELETE',
    url: `/api/documents/${document.id}`,
    response: status === 200 ? {} : { message: 'boom' },
    status,
  })

/** A file under `playwright/documents/fixtures/`, generated for these tests. */
export const fixtureFile = (name: string) =>
  readFileSync(new URL(`./fixtures/${name}`, import.meta.url))

const contentTypes: Record<string, string> = {
  pdf: 'application/pdf',
  xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
}

/**
 * Serves `body` for the stored file at `url` (e.g. `/samples/supply-agreement.pdf`) instead of the
 * sample in `public/`: the Playwright stand-in for swapping the PDF viewer or the spreadsheet
 * reader, since it cannot replace a component or a module inside the running app. Returns the
 * requests it answered.
 */
export const serveFile = async (page: Page, url: string, body: Buffer | string) => {
  const calls: string[] = []
  await page.route(
    (actual) => actual.pathname === url,
    async (route) => {
      calls.push(new URL(route.request().url()).pathname)
      const extension = url.split('.').pop() ?? ''
      await route.fulfill({
        body,
        contentType: contentTypes[extension] ?? 'application/octet-stream',
      })
    },
  )
  return calls
}
