import { expect, screenDom, screenDomGlobal, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

import {
  delivered,
  inTransit,
  labelCreated,
  LIST_URL,
  mockShipment,
  mockShipments,
} from './shipments.mocks'

describe('Shipments', () => {
  beforeEach(async () => {
    twd.clearRequestMockRules()
    await signInAs(users.admin)
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  describe('List', () => {
    it('should show the newest shipments first with order, customer, carrier, status and date', async () => {
      await mockShipments([labelCreated, delivered], { url: LIST_URL })
      await twd.visit('/shipments')
      await twd.waitForRequest('getShipments')

      const row = await screenDom.findByRole('row', { name: /DHL8800000/ })
      twd.should(row, 'contain.text', 'ORD-1001')
      twd.should(row, 'contain.text', 'Margaret Hamilton')
      twd.should(row, 'contain.text', 'DHL')
      twd.should(row, 'contain.text', 'Label created')
      twd.should(row, 'contain.text', '27 Jan 2026')
      const deliveredRow = await screenDom.findByRole('row', { name: /UPS8800913/ })
      twd.should(deliveredRow, 'contain.text', 'Delivered')
      twd.should(
        await screenDom.findByRole('link', { name: 'ORD-1003' }),
        'have.attr',
        'href',
        '/orders/1003',
      )
      twd.should(await screenDom.findByText('Showing 1–2 of 2 shipments'), 'be.visible')
    })

    it('should search on the server and keep the term in the URL', async () => {
      await mockShipments([labelCreated, delivered])
      await twd.visit('/shipments')
      await twd.waitForRequest('getShipments')

      await mockShipments([delivered], { url: `${LIST_URL}&q=UPS88` })
      await userEvent.type(await screenDom.findByLabelText('Search shipments'), 'UPS88')
      await userEvent.click(await screenDom.findByRole('button', { name: 'Search' }))
      await twd.waitForRequest('getShipments')

      await twd.waitFor(() => {
        expect(screenDom.queryByRole('row', { name: /DHL8800000/ })).to.equal(null)
      })
      twd.should(await screenDom.findByRole('row', { name: /UPS8800913/ }), 'be.visible')
      await twd.url().should('contain.url', '/shipments?search=UPS88')
    })

    it('should filter by carrier and by status', async () => {
      await mockShipments([labelCreated, delivered, inTransit])
      await twd.visit('/shipments')
      await twd.waitForRequest('getShipments')

      await mockShipments([delivered, inTransit], { url: `${LIST_URL}&carrier=UPS` })
      await userEvent.click(await screenDom.findByRole('combobox', { name: 'Filter by carrier' }))
      await userEvent.click(await screenDomGlobal.findByRole('option', { name: 'UPS' }))
      await twd.waitForRequest('getShipments')
      await twd.url().should('contain.url', '/shipments?carrier=UPS')

      await mockShipments([delivered], { url: `${LIST_URL}&carrier=UPS&status=delivered` })
      await userEvent.click(await screenDom.findByRole('combobox', { name: 'Filter by status' }))
      await userEvent.click(await screenDomGlobal.findByRole('option', { name: 'Delivered' }))
      await twd.waitForRequest('getShipments')

      await twd.waitFor(() => {
        expect(screenDom.queryByRole('row', { name: /SEU8801826/ })).to.equal(null)
      })
      twd.should(await screenDom.findByRole('row', { name: /UPS8800913/ }), 'be.visible')
      await twd.url().should('contain.url', '/shipments?carrier=UPS&status=delivered')
    })

    it('should read the filters from the URL when the page is opened', async () => {
      await mockShipments([inTransit], {
        url: `${LIST_URL}&q=grace&carrier=SEUR&status=in_transit`,
      })
      await twd.visit('/shipments?search=grace&carrier=SEUR&status=in_transit')
      await twd.waitForRequest('getShipments')

      twd.should(await screenDom.findByRole('row', { name: /SEU8801826/ }), 'be.visible')
      twd.should(await screenDom.findByLabelText('Search shipments'), 'have.value', 'grace')
      twd.should(
        await screenDom.findByRole('combobox', { name: 'Filter by carrier' }),
        'contain.text',
        'SEUR',
      )
      twd.should(
        await screenDom.findByRole('combobox', { name: 'Filter by status' }),
        'contain.text',
        'In transit',
      )
    })

    it('should move between pages', async () => {
      await mockShipments([labelCreated], { total: 21 })
      await twd.visit('/shipments')
      await twd.waitForRequest('getShipments')

      twd.should(await screenDom.findByText('Page 1 of 3'), 'be.visible')
      await mockShipments([delivered], { url: '/api/shipments?_page=2&_limit=10', total: 21 })
      await userEvent.click(await screenDom.findByRole('button', { name: 'Next' }))
      await twd.waitForRequest('getShipments')

      twd.should(await screenDom.findByText('Showing 11–20 of 21 shipments'), 'be.visible')
      twd.should(await screenDom.findByRole('row', { name: /UPS8800913/ }), 'be.visible')
      await twd.url().should('contain.url', '/shipments?page=2')
    })

    it('should say there are no shipments and offer to clear the filters', async () => {
      await mockShipments([])
      await twd.visit('/shipments?carrier=Correos')
      await twd.waitForRequest('getShipments')

      twd.should(await screenDom.findByText('No shipments match your filters'), 'be.visible')

      await mockShipments([], { url: LIST_URL })
      await userEvent.click(await screenDom.findByRole('button', { name: 'Clear filters' }))
      await twd.waitForRequest('getShipments')

      twd.should(await screenDom.findByText('No shipments yet'), 'be.visible')
      expect(screenDom.queryByRole('button', { name: 'Clear filters' })).to.equal(null)
    })

    it('should show an error when the list fails and load it again on retry', async () => {
      await mockShipments([], { status: 500 })
      await twd.visit('/shipments')
      await twd.waitForRequest('getShipments')

      twd.should(await screenDom.findByRole('alert'), 'contain.text', 'Could not load shipments')

      await mockShipments([labelCreated])
      await userEvent.click(await screenDom.findByRole('button', { name: 'Retry' }))
      await twd.waitForRequest('getShipments')

      twd.should(await screenDom.findByRole('row', { name: /DHL8800000/ }), 'be.visible')
      expect(screenDom.queryByRole('alert')).to.equal(null)
    })

    it('should open a shipment from its tracking number', async () => {
      await mockShipments([labelCreated])
      await mockShipment(labelCreated)
      await twd.visit('/shipments')
      await twd.waitForRequest('getShipments')

      await userEvent.click(await screenDom.findByRole('link', { name: 'DHL8800000' }))
      await twd.waitForRequest('getShipment')

      twd.should(
        await screenDom.findByRole('heading', { name: /DHL8800000/, level: 1 }),
        'be.visible',
      )
      await twd.url().should('contain.url', '/shipments/1')
    })
  })
})
