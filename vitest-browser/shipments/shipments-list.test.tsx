import { screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import { currentUrl, renderApp } from '../support/render'
import { signInAs, users } from '../support/session'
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
    await signInAs(users.admin)
  })

  describe('List', () => {
    it('should show the newest shipments first with order, customer, carrier, status and date', async () => {
      mockShipments([labelCreated, delivered], { url: LIST_URL })
      renderApp('/shipments')

      const row = await screen.findByRole('row', { name: /DHL8800000/ })
      expect(row).toHaveTextContent('ORD-1001')
      expect(row).toHaveTextContent('Margaret Hamilton')
      expect(row).toHaveTextContent('DHL')
      expect(row).toHaveTextContent('Label created')
      expect(row).toHaveTextContent('27 Jan 2026')
      expect(screen.getByRole('row', { name: /UPS8800913/ })).toHaveTextContent('Delivered')
      expect(screen.getByRole('link', { name: 'ORD-1003' })).toHaveAttribute('href', '/orders/1003')
      expect(screen.getByText('Showing 1–2 of 2 shipments')).toBeVisible()
    })

    it('should search on the server and keep the term in the URL', async () => {
      mockShipments([labelCreated, delivered])
      const { router, user } = renderApp('/shipments')
      await waitFor(() => expect(screen.getByRole('row', { name: /DHL8800000/ })).toBeVisible())

      mockShipments([delivered], { url: `${LIST_URL}&q=UPS88` })
      await user.type(screen.getByLabelText('Search shipments'), 'UPS88')
      await user.click(screen.getByRole('button', { name: 'Search' }))

      await waitFor(() => expect(screen.queryByRole('row', { name: /DHL8800000/ })).toBeNull())
      expect(screen.getByRole('row', { name: /UPS8800913/ })).toBeVisible()
      expect(currentUrl(router)).toBe('/shipments?search=UPS88')
    })

    it('should filter by carrier and by status', async () => {
      mockShipments([labelCreated, delivered, inTransit])
      const { router, user } = renderApp('/shipments')
      await waitFor(() => expect(screen.getByRole('row', { name: /DHL8800000/ })).toBeVisible())

      mockShipments([delivered, inTransit], { url: `${LIST_URL}&carrier=UPS` })
      await user.click(screen.getByRole('combobox', { name: 'Filter by carrier' }))
      await user.click(await screen.findByRole('option', { name: 'UPS' }))
      await waitFor(() => expect(screen.queryByRole('row', { name: /DHL8800000/ })).toBeNull())
      expect(currentUrl(router)).toBe('/shipments?carrier=UPS')

      mockShipments([delivered], { url: `${LIST_URL}&carrier=UPS&status=delivered` })
      await user.click(screen.getByRole('combobox', { name: 'Filter by status' }))
      await user.click(await screen.findByRole('option', { name: 'Delivered' }))

      await waitFor(() => expect(screen.queryByRole('row', { name: /SEU8801826/ })).toBeNull())
      expect(screen.getByRole('row', { name: /UPS8800913/ })).toBeVisible()
      expect(currentUrl(router)).toBe('/shipments?carrier=UPS&status=delivered')
    })

    it('should read the filters from the URL when the page is opened', async () => {
      mockShipments([inTransit], { url: `${LIST_URL}&q=grace&carrier=SEUR&status=in_transit` })
      renderApp('/shipments?search=grace&carrier=SEUR&status=in_transit')

      await waitFor(() => expect(screen.getByRole('row', { name: /SEU8801826/ })).toBeVisible())
      expect(screen.getByLabelText('Search shipments')).toHaveValue('grace')
      expect(screen.getByRole('combobox', { name: 'Filter by carrier' })).toHaveTextContent('SEUR')
      expect(screen.getByRole('combobox', { name: 'Filter by status' })).toHaveTextContent(
        'In transit',
      )
    })

    it('should move between pages', async () => {
      mockShipments([labelCreated], { total: 21 })
      const { router, user } = renderApp('/shipments')

      await waitFor(() => expect(screen.getByText('Page 1 of 3')).toBeVisible())
      mockShipments([delivered], { url: '/api/shipments?_page=2&_limit=10', total: 21 })
      await user.click(screen.getByRole('button', { name: 'Next' }))

      await waitFor(() => expect(screen.getByText('Showing 11–20 of 21 shipments')).toBeVisible())
      await waitFor(() => expect(screen.getByRole('row', { name: /UPS8800913/ })).toBeVisible())
      expect(currentUrl(router)).toBe('/shipments?page=2')
    })

    it('should say there are no shipments and offer to clear the filters', async () => {
      mockShipments([])
      const { user } = renderApp('/shipments?carrier=Correos')

      await waitFor(() => expect(screen.getByText('No shipments match your filters')).toBeVisible())

      mockShipments([], { url: LIST_URL })
      await user.click(screen.getByRole('button', { name: 'Clear filters' }))

      await waitFor(() => expect(screen.getByText('No shipments yet')).toBeVisible())
      expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull()
    })

    it('should show an error when the list fails and load it again on retry', async () => {
      mockShipments([], { status: 500 })
      const { user } = renderApp('/shipments')

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not load shipments')

      mockShipments([labelCreated])
      await user.click(screen.getByRole('button', { name: 'Retry' }))

      await waitFor(() => expect(screen.getByRole('row', { name: /DHL8800000/ })).toBeVisible())
      expect(screen.queryByRole('alert')).toBeNull()
    })

    it('should open a shipment from its tracking number', async () => {
      mockShipments([labelCreated])
      mockShipment(labelCreated)
      const { router, user } = renderApp('/shipments')

      await user.click(await screen.findByRole('link', { name: 'DHL8800000' }))

      await waitFor(() =>
        expect(screen.getByRole('heading', { name: /DHL8800000/, level: 1 })).toBeVisible(),
      )
      expect(currentUrl(router)).toBe('/shipments/1')
    })
  })
})
