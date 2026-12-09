import type { Invoice } from '@/features/invoices/types'
import type { Shipment } from '@/features/shipments/types'
import type { Ticket } from '@/features/tickets/types'

import { mockApi } from '../support/api'

export { inTransit } from '@/features/shipments/tests/shipments.fixtures'
export { openTicket } from '@/features/tickets/tests/tickets.fixtures'

export const mockLogin = (response: unknown, status = 200) =>
  mockApi({ method: 'POST', url: '/api/login', response, status })

export const mockLogout = () => mockApi({ method: 'POST', url: '/api/logout', status: 204 })

const mockList = <T>(url: string, items: T[]) =>
  mockApi({
    method: 'GET',
    url,
    response: items,
    headers: { 'X-Total-Count': String(items.length) },
  })

/** Any GET of the invoice list, whatever its query. */
export const mockInvoices = (invoices: Invoice[]) => mockList('/api/invoices', invoices)

export const mockShipments = (shipments: Shipment[]) => mockList('/api/shipments', shipments)

export const mockTickets = (tickets: Ticket[]) => mockList('/api/tickets', tickets)
