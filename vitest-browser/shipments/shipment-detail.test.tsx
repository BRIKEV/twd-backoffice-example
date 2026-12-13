import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import type { Shipment } from '@/features/shipments/types'

import { mockApi } from '../support/api'
import { renderApp } from '../support/render'
import { signInAs, users } from '../support/session'
import { delivered, inTransit, labelCreated, mockShipment } from './shipments.mocks'

type TrackBody = { status: string; events: Array<Record<string, unknown>> }

const openShipment = async (shipment: Shipment) => {
  mockShipment(shipment)
  const view = renderApp(`/shipments/${shipment.id}`)
  await screen.findByRole('heading', { name: new RegExp(shipment.trackingNumber), level: 1 })
  return view
}

const mockTrack = (shipment: Shipment, response: Partial<Shipment>, status = 200) =>
  mockApi({
    method: 'PATCH',
    url: `/api/shipments/${shipment.id}`,
    response: status === 200 ? { ...shipment, ...response } : { message: 'Carrier down' },
    status,
  })

describe('Shipments', () => {
  beforeEach(async () => {
    await signInAs(users.admin)
  })

  describe('Detail', () => {
    it('should show the shipment and its tracking history in order', async () => {
      await openShipment(delivered)

      expect(screen.getByRole('heading', { name: /UPS8800913/, level: 1 })).toHaveTextContent(
        'Delivered',
      )
      expect(screen.getByText('UPS · Ada Lovelace')).toBeVisible()
      expect(screen.getByRole('link', { name: 'ORD-1003' })).toHaveAttribute('href', '/orders/1003')

      const steps = within(screen.getByRole('list', { name: 'Tracking history' })).getAllByRole(
        'listitem',
      )
      expect(steps).toHaveLength(3)
      expect(steps[0]).toHaveTextContent('Label created')
      expect(steps[0]).toHaveTextContent('Madrid warehouse · 02 Jan 2026, 09:00')
      expect(steps[1]).toHaveTextContent('Zaragoza hub')
      expect(steps[2]).toHaveTextContent('Customer address · 02 Jan 2026, 23:30')
      expect(screen.queryByRole('button', { name: /^Mark/ })).toBeNull()
    })

    it('should mark a new shipment in transit from the Zaragoza hub', async () => {
      const { user } = await openShipment(labelCreated)
      const event = {
        status: 'in_transit',
        location: 'Zaragoza hub',
        at: '2026-01-28T08:00:00.000Z',
      }
      const requests = mockTrack(labelCreated, {
        status: 'in_transit',
        events: [...labelCreated.events, event as Shipment['events'][number]],
      })

      await user.click(screen.getByRole('button', { name: 'Mark in transit' }))

      await waitFor(() => expect(screen.getByText('DHL8800000 is now in transit')).toBeVisible())
      expect(requests).toHaveLength(1)
      const body = requests[0]!.body as TrackBody
      expect(body.status).toBe('in_transit')
      expect(body.events).toHaveLength(2)
      expect(body.events[0]).toEqual(labelCreated.events[0])
      expect(body.events[1]).toMatchObject({ status: 'in_transit', location: 'Zaragoza hub' })
      expect(body.events[1]!.at).toEqual(expect.any(String))
      expect(screen.getByRole('heading', { name: /DHL8800000/, level: 1 })).toHaveTextContent(
        'In transit',
      )
      expect(screen.getByRole('button', { name: 'Mark delivered' })).toBeVisible()
      expect(screen.getByRole('button', { name: 'Mark returned' })).toBeVisible()
    })

    it('should mark a shipment in transit as delivered at the customer address', async () => {
      const { user } = await openShipment(inTransit)
      const requests = mockTrack(inTransit, { status: 'delivered' })

      await user.click(screen.getByRole('button', { name: 'Mark delivered' }))

      await waitFor(() => expect(screen.getByText('SEU8801826 is now delivered')).toBeVisible())
      expect(requests).toHaveLength(1)
      const body = requests[0]!.body as TrackBody
      expect(body.status).toBe('delivered')
      expect(body.events).toHaveLength(3)
      expect(body.events[2]).toMatchObject({ status: 'delivered', location: 'Customer address' })
    })

    it('should mark a shipment in transit as returned to the Madrid warehouse', async () => {
      const { user } = await openShipment(inTransit)
      const requests = mockTrack(inTransit, { status: 'returned' })

      await user.click(screen.getByRole('button', { name: 'Mark returned' }))

      await waitFor(() =>
        expect(screen.getByRole('heading', { name: /SEU8801826/, level: 1 })).toHaveTextContent(
          'Returned',
        ),
      )
      const body = requests[0]!.body as TrackBody
      expect(body.status).toBe('returned')
      expect(body.events[2]).toMatchObject({ status: 'returned', location: 'Madrid warehouse' })
      expect(screen.queryByRole('button', { name: /^Mark/ })).toBeNull()
    })

    it('should keep the status and tell the user when the update fails', async () => {
      const { user } = await openShipment(labelCreated)
      const requests = mockTrack(labelCreated, {}, 502)

      await user.click(screen.getByRole('button', { name: 'Mark in transit' }))

      await waitFor(() => expect(screen.getByText('Could not update DHL8800000')).toBeVisible())
      expect(requests).toHaveLength(1)
      expect(screen.getByRole('heading', { name: /DHL8800000/, level: 1 })).toHaveTextContent(
        'Label created',
      )
    })

    it('should say the shipment does not exist when the server answers 404', async () => {
      mockShipment(labelCreated, 404)
      renderApp('/shipments/1')

      await waitFor(() =>
        expect(screen.getByRole('heading', { name: 'Shipment not found' })).toBeVisible(),
      )
      expect(screen.getByRole('link', { name: 'Back to shipments' })).toBeVisible()
    })

    it('should show an error for any other failure and load it again on retry', async () => {
      mockShipment(labelCreated, 500)
      const { user } = renderApp('/shipments/1')

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the shipment')

      mockShipment(labelCreated)
      await user.click(screen.getByRole('button', { name: 'Retry' }))

      await waitFor(() =>
        expect(screen.getByRole('heading', { name: /DHL8800000/, level: 1 })).toBeVisible(),
      )
    })
  })
})
