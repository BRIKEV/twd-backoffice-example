import type { Page } from '@playwright/test'

import type { Shipment } from '../../src/features/shipments/types'
import { mockApi } from '../support/api'

export * from '../../src/features/shipments/tests/shipments.fixtures'

export const mockShipments = (
  page: Page,
  shipments: Shipment[],
  { url = '/api/shipments', total = shipments.length, status = 200 } = {},
) =>
  mockApi(page, {
    method: 'GET',
    url,
    response: status === 200 ? shipments : { message: 'Internal Server Error' },
    headers: { 'X-Total-Count': String(total) },
    status,
  })

export const mockShipment = (page: Page, shipment: Shipment, status = 200) =>
  mockApi(page, {
    method: 'GET',
    url: `/api/shipments/${shipment.id}`,
    response: status === 200 ? shipment : { message: 'Not found' },
    status,
  })
