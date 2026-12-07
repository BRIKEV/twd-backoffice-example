import { expect, screenDom, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

import type { Shipment } from '../types'
import { delivered, inTransit, labelCreated, mockShipment } from './shipments.mocks'

const openShipment = async (shipment: Shipment) => {
  await mockShipment(shipment)
  await twd.visit(`/shipments/${shipment.id}`)
  await twd.waitForRequest('getShipment')
}

const mockTrack = (shipment: Shipment, response: Partial<Shipment>, status = 200) =>
  twd.mockRequest('trackShipment', {
    method: 'PATCH',
    url: `/api/shipments/${shipment.id}`,
    response: status === 200 ? { ...shipment, ...response } : { message: 'Carrier down' },
    status,
  })

describe('Shipments', () => {
  beforeEach(async () => {
    twd.clearRequestMockRules()
    await signInAs(users.admin)
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  describe('Detail', () => {
    it('should show the shipment and its tracking history in order', async () => {
      await openShipment(delivered)

      const heading = await screenDom.findByRole('heading', { name: /UPS8800913/, level: 1 })
      twd.should(heading, 'contain.text', 'Delivered')
      twd.should(await screenDom.findByText('UPS · Ada Lovelace'), 'be.visible')
      twd.should(
        await screenDom.findByRole('link', { name: 'ORD-1003' }),
        'have.attr',
        'href',
        '/orders/1003',
      )

      const history = await screenDom.findByRole('list', { name: 'Tracking history' })
      const steps = history.querySelectorAll('li')
      expect(steps).to.have.length(3)
      twd.should(steps[0]!, 'contain.text', 'Label created')
      twd.should(steps[0]!, 'contain.text', 'Madrid warehouse · 02 Jan 2026, 09:00')
      twd.should(steps[1]!, 'contain.text', 'Zaragoza hub')
      twd.should(steps[2]!, 'contain.text', 'Customer address · 02 Jan 2026, 23:30')
      expect(screenDom.queryByRole('button', { name: /^Mark/ })).to.equal(null)
    })

    it('should mark a new shipment in transit from the Zaragoza hub', async () => {
      await openShipment(labelCreated)
      const event = {
        status: 'in_transit',
        location: 'Zaragoza hub',
        at: '2026-01-28T08:00:00.000Z',
      }
      await mockTrack(labelCreated, {
        status: 'in_transit',
        events: [...labelCreated.events, event as Shipment['events'][number]],
      })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Mark in transit' }))
      const rule = await twd.waitForRequest('trackShipment')

      expect(rule.request.status).to.equal('in_transit')
      expect(rule.request.events).to.have.length(2)
      expect(rule.request.events[0]).to.deep.equal(labelCreated.events[0])
      expect(rule.request.events[1]).to.deep.include({
        status: 'in_transit',
        location: 'Zaragoza hub',
      })
      expect(rule.request.events[1].at).to.be.a('string')
      twd.should(await screenDom.findByText('DHL8800000 is now in transit'), 'be.visible')
      const heading = await screenDom.findByRole('heading', { name: /DHL8800000/, level: 1 })
      twd.should(heading, 'contain.text', 'In transit')
      twd.should(await screenDom.findByRole('button', { name: 'Mark delivered' }), 'be.visible')
      twd.should(await screenDom.findByRole('button', { name: 'Mark returned' }), 'be.visible')
    })

    it('should mark a shipment in transit as delivered at the customer address', async () => {
      await openShipment(inTransit)
      await mockTrack(inTransit, { status: 'delivered' })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Mark delivered' }))
      const rule = await twd.waitForRequest('trackShipment')

      expect(rule.request.status).to.equal('delivered')
      expect(rule.request.events).to.have.length(3)
      expect(rule.request.events[2]).to.deep.include({
        status: 'delivered',
        location: 'Customer address',
      })
      twd.should(await screenDom.findByText('SEU8801826 is now delivered'), 'be.visible')
    })

    it('should mark a shipment in transit as returned to the Madrid warehouse', async () => {
      await openShipment(inTransit)
      await mockTrack(inTransit, { status: 'returned' })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Mark returned' }))
      const rule = await twd.waitForRequest('trackShipment')

      expect(rule.request.status).to.equal('returned')
      expect(rule.request.events[2]).to.deep.include({
        status: 'returned',
        location: 'Madrid warehouse',
      })
      const heading = await screenDom.findByRole('heading', { name: /SEU8801826/, level: 1 })
      twd.should(heading, 'contain.text', 'Returned')
      expect(screenDom.queryByRole('button', { name: /^Mark/ })).to.equal(null)
    })

    it('should keep the status and tell the user when the update fails', async () => {
      await openShipment(labelCreated)
      await mockTrack(labelCreated, {}, 502)

      await userEvent.click(await screenDom.findByRole('button', { name: 'Mark in transit' }))
      await twd.waitForRequest('trackShipment')

      twd.should(await screenDom.findByText('Could not update DHL8800000'), 'be.visible')
      const heading = await screenDom.findByRole('heading', { name: /DHL8800000/, level: 1 })
      twd.should(heading, 'contain.text', 'Label created')
    })

    it('should say the shipment does not exist when the server answers 404', async () => {
      await mockShipment(labelCreated, 404)
      await twd.visit('/shipments/1')
      await twd.waitForRequest('getShipment')

      twd.should(
        await screenDom.findByRole('heading', { name: 'Shipment not found' }),
        'be.visible',
      )
      twd.should(await screenDom.findByRole('link', { name: 'Back to shipments' }), 'be.visible')
    })

    it('should show an error for any other failure and load it again on retry', async () => {
      await mockShipment(labelCreated, 500)
      await twd.visit('/shipments/1')
      await twd.waitForRequest('getShipment')

      twd.should(await screenDom.findByRole('alert'), 'contain.text', 'Could not load the shipment')

      await mockShipment(labelCreated)
      await userEvent.click(await screenDom.findByRole('button', { name: 'Retry' }))
      await twd.waitForRequest('getShipment')

      twd.should(
        await screenDom.findByRole('heading', { name: /DHL8800000/, level: 1 }),
        'be.visible',
      )
    })
  })
})
