import type { Page } from '@playwright/test'

import type { Invoice } from '../../src/features/invoices/types'
import type { Shipment } from '../../src/features/shipments/types'
import { mockApi } from '../support/api'

export { inTransit } from '../../src/features/shipments/tests/shipments.fixtures'

/** Starts the test signed out: GET /api/me answers 401. Call it before the first `page.goto`. */
export const signOut = (page: Page) =>
  mockApi(page, {
    method: 'GET',
    url: '/api/me',
    response: { message: 'Not signed in' },
    status: 401,
  })

export const mockLogin = (page: Page, response: unknown, status = 200) =>
  mockApi(page, { method: 'POST', url: '/api/login', response, status })

export const mockLogout = (page: Page) =>
  mockApi(page, { method: 'POST', url: '/api/logout', status: 204 })

/** Any GET of the invoice list, whatever its query. */
export const mockInvoices = (page: Page, invoices: Invoice[]) =>
  mockApi(page, {
    method: 'GET',
    url: '/api/invoices',
    response: invoices,
    headers: { 'X-Total-Count': String(invoices.length) },
  })

export const mockShipments = (page: Page, shipments: Shipment[]) =>
  mockApi(page, {
    method: 'GET',
    url: '/api/shipments',
    response: shipments,
    headers: { 'X-Total-Count': String(shipments.length) },
  })
