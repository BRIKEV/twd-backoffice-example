import { screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import { currentUrl, renderApp } from '../support/render'
import { signInAs, users } from '../support/session'
import {
  allStock,
  barcelona,
  lisbon,
  madrid,
  madridStock,
  mockAllStock,
  mockStock,
  mockWarehouse,
  mockWarehouses,
} from './warehouses.mocks'

describe('Warehouses', () => {
  beforeEach(async () => {
    await signInAs(users.admin)
  })

  describe('List', () => {
    it('should show a card per warehouse with its location and how full it is', async () => {
      const warehouses = mockWarehouses([barcelona, lisbon, madrid])
      const stock = mockAllStock(allStock)
      renderApp('/warehouses')

      const card = await screen.findByRole('article', { name: 'Madrid Central' })
      expect(card).toHaveTextContent('MAD-1 · Madrid, Spain')
      expect(card).toHaveTextContent('1,234 of 5,000 units')
      const usage = screen.getByRole('progressbar', { name: 'Madrid Central capacity' })
      expect(usage).toHaveAttribute('aria-valuenow', '25')
      expect(usage).toHaveAttribute('aria-valuetext', '1,234 of 5,000 units')

      expect(screen.getByRole('article', { name: 'Barcelona Port' })).toHaveTextContent(
        '300 of 3,000 units',
      )
      expect(screen.getByRole('article', { name: 'Lisbon Hub' })).toHaveTextContent(
        '0 of 2,000 units',
      )
      // The usage of every card comes from the same two requests.
      expect(warehouses).toHaveLength(1)
      expect(stock).toHaveLength(1)
    })

    it('should say there are no warehouses yet when the list is empty', async () => {
      mockWarehouses([])
      mockAllStock([])
      renderApp('/warehouses')

      await waitFor(() => expect(screen.getByText('No warehouses yet')).toBeVisible())
    })

    it('should show an error when the warehouses fail and load them again on retry', async () => {
      mockWarehouses([], 500)
      mockAllStock(allStock)
      const { user } = renderApp('/warehouses')

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not load warehouses')

      mockWarehouses([madrid])
      mockAllStock(allStock)
      await user.click(screen.getByRole('button', { name: 'Retry' }))

      await waitFor(() =>
        expect(screen.getByRole('article', { name: 'Madrid Central' })).toBeVisible(),
      )
      expect(screen.queryByRole('alert')).toBeNull()
    })

    it('should open a warehouse from its name', async () => {
      // `/api/stock` also matches `/api/stock?warehouseId=1…` and the newest mock wins, so the
      // detail's stock goes last.
      mockWarehouses([madrid])
      mockAllStock(allStock)
      mockStock(madridStock)
      mockWarehouse(madrid)
      const { router, user } = renderApp('/warehouses')

      await user.click(await screen.findByRole('link', { name: 'Madrid Central' }))

      await waitFor(() =>
        expect(screen.getByRole('heading', { name: 'Madrid Central', level: 1 })).toBeVisible(),
      )
      expect(currentUrl(router)).toBe('/warehouses/1')
    })
  })
})
