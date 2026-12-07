import { type Page } from '@playwright/test'

import { expect, test } from '../support/test'

import type { Shipment } from '../../src/features/shipments/types'
import { mockApi } from '../support/api'
import { signInAs, users } from '../support/session'
import { delivered, inTransit, labelCreated, mockShipment } from './shipments.mocks'

const openShipment = async (page: Page, shipment: Shipment) => {
  await mockShipment(page, shipment)
  await page.goto(`/shipments/${shipment.id}`)
  await expect(
    page.getByRole('heading', { name: new RegExp(shipment.trackingNumber), level: 1 }),
  ).toBeVisible()
}

const mockTrack = (page: Page, shipment: Shipment, response: Partial<Shipment>, status = 200) =>
  mockApi(page, {
    method: 'PATCH',
    url: `/api/shipments/${shipment.id}`,
    response: status === 200 ? { ...shipment, ...response } : { message: 'Carrier down' },
    status,
  })

test.describe('Shipments', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, users.admin)
  })

  test.describe('Detail', () => {
    test('should show the shipment and its tracking history in order', async ({ page }) => {
      await openShipment(page, delivered)

      await expect(page.getByRole('heading', { name: /UPS8800913/, level: 1 })).toContainText(
        'Delivered',
      )
      await expect(page.getByText('UPS · Ada Lovelace')).toBeVisible()
      await expect(page.getByRole('link', { name: 'ORD-1003' })).toHaveAttribute(
        'href',
        '/orders/1003',
      )

      const steps = page.getByRole('list', { name: 'Tracking history' }).getByRole('listitem')
      await expect(steps).toHaveCount(3)
      await expect(steps.nth(0)).toContainText('Label created')
      await expect(steps.nth(0)).toContainText('Madrid warehouse · 02 Jan 2026, 09:00')
      await expect(steps.nth(1)).toContainText('Zaragoza hub')
      await expect(steps.nth(2)).toContainText('Customer address · 02 Jan 2026, 23:30')
      await expect(page.getByRole('button', { name: /^Mark/ })).toHaveCount(0)
    })

    test('should mark a new shipment in transit from the Zaragoza hub', async ({ page }) => {
      await openShipment(page, labelCreated)
      const event = {
        status: 'in_transit',
        location: 'Zaragoza hub',
        at: '2026-01-28T08:00:00.000Z',
      }
      const calls = await mockTrack(page, labelCreated, {
        status: 'in_transit',
        events: [...labelCreated.events, event as Shipment['events'][number]],
      })

      await page.getByRole('button', { name: 'Mark in transit' }).click()

      await expect.poll(() => calls.length).toBe(1)
      const body = calls[0].postDataJSON()
      expect(body.status).toBe('in_transit')
      expect(body.events).toHaveLength(2)
      expect(body.events[0]).toEqual(labelCreated.events[0])
      expect(body.events[1]).toMatchObject({ status: 'in_transit', location: 'Zaragoza hub' })
      expect(typeof body.events[1].at).toBe('string')
      await expect(page.getByText('DHL8800000 is now in transit')).toBeVisible()
      await expect(page.getByRole('heading', { name: /DHL8800000/, level: 1 })).toContainText(
        'In transit',
      )
      await expect(page.getByRole('button', { name: 'Mark delivered' })).toBeVisible()
      await expect(page.getByRole('button', { name: 'Mark returned' })).toBeVisible()
    })

    test('should mark a shipment in transit as delivered at the customer address', async ({
      page,
    }) => {
      await openShipment(page, inTransit)
      const calls = await mockTrack(page, inTransit, { status: 'delivered' })

      await page.getByRole('button', { name: 'Mark delivered' }).click()

      await expect.poll(() => calls.length).toBe(1)
      const body = calls[0].postDataJSON()
      expect(body.status).toBe('delivered')
      expect(body.events).toHaveLength(3)
      expect(body.events[2]).toMatchObject({ status: 'delivered', location: 'Customer address' })
      await expect(page.getByText('SEU8801826 is now delivered')).toBeVisible()
    })

    test('should mark a shipment in transit as returned to the Madrid warehouse', async ({
      page,
    }) => {
      await openShipment(page, inTransit)
      const calls = await mockTrack(page, inTransit, { status: 'returned' })

      await page.getByRole('button', { name: 'Mark returned' }).click()

      await expect.poll(() => calls.length).toBe(1)
      const body = calls[0].postDataJSON()
      expect(body.status).toBe('returned')
      expect(body.events[2]).toMatchObject({ status: 'returned', location: 'Madrid warehouse' })
      await expect(page.getByRole('heading', { name: /SEU8801826/, level: 1 })).toContainText(
        'Returned',
      )
      await expect(page.getByRole('button', { name: /^Mark/ })).toHaveCount(0)
    })

    test('should keep the status and tell the user when the update fails', async ({ page }) => {
      await openShipment(page, labelCreated)
      const calls = await mockTrack(page, labelCreated, {}, 502)

      await page.getByRole('button', { name: 'Mark in transit' }).click()
      await expect.poll(() => calls.length).toBe(1)

      await expect(page.getByText('Could not update DHL8800000')).toBeVisible()
      await expect(page.getByRole('heading', { name: /DHL8800000/, level: 1 })).toContainText(
        'Label created',
      )
    })

    test('should say the shipment does not exist when the server answers 404', async ({ page }) => {
      await mockShipment(page, labelCreated, 404)
      await page.goto('/shipments/1')

      await expect(page.getByRole('heading', { name: 'Shipment not found' })).toBeVisible()
      await expect(page.getByRole('link', { name: 'Back to shipments' })).toBeVisible()
    })

    test('should show an error for any other failure and load it again on retry', async ({
      page,
    }) => {
      await mockShipment(page, labelCreated, 500)
      await page.goto('/shipments/1')

      await expect(page.getByRole('alert')).toContainText('Could not load the shipment')

      await mockShipment(page, labelCreated)
      await page.getByRole('button', { name: 'Retry' }).click()

      await expect(page.getByRole('heading', { name: /DHL8800000/, level: 1 })).toBeVisible()
    })
  })
})
