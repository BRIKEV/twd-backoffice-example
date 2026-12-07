import type { Invoice } from '../../../src/features/invoices/types'
import type { Shipment } from '../../../src/features/shipments/types'
import { mockApi } from '../../support/api'

export { inTransit } from '../../../src/features/shipments/tests/shipments.fixtures'

/** Starts the test signed out: GET /api/me answers 401. Call it before the first `cy.visit`. */
export const signOut = () =>
  mockApi('getMe', {
    method: 'GET',
    url: '/api/me',
    response: { message: 'Not signed in' },
    status: 401,
  })

export const mockLogin = (response: unknown, status = 200) =>
  mockApi('login', { method: 'POST', url: '/api/login', response, status })

export const mockLogout = () =>
  mockApi('logout', { method: 'POST', url: '/api/logout', response: null, status: 204 })

/** Any GET of the invoice list, whatever its query. */
export const mockInvoices = (invoices: Invoice[]) =>
  mockApi('getInvoices', {
    method: 'GET',
    url: '/api/invoices',
    response: invoices,
    headers: { 'X-Total-Count': String(invoices.length) },
  })

export const mockShipments = (shipments: Shipment[]) =>
  mockApi('getShipments', {
    method: 'GET',
    url: '/api/shipments',
    response: shipments,
    headers: { 'X-Total-Count': String(shipments.length) },
  })
