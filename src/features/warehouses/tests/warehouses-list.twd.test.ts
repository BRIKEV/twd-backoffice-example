import { expect, screenDom, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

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
    twd.clearRequestMockRules()
    await signInAs(users.admin)
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  describe('List', () => {
    it('should show a card per warehouse with its location and how full it is', async () => {
      await mockWarehouses([barcelona, lisbon, madrid])
      await mockAllStock(allStock)
      await twd.visit('/warehouses')
      await twd.waitForRequests(['getWarehouses', 'getAllStock'])

      const card = await screenDom.findByRole('article', { name: 'Madrid Central' })
      twd.should(card, 'contain.text', 'MAD-1 · Madrid, Spain')
      twd.should(card, 'contain.text', '1,234 of 5,000 units')
      const usage = await screenDom.findByRole('progressbar', { name: 'Madrid Central capacity' })
      twd.should(usage, 'have.attr', 'aria-valuenow', '25')
      twd.should(usage, 'have.attr', 'aria-valuetext', '1,234 of 5,000 units')

      twd.should(
        await screenDom.findByRole('article', { name: 'Barcelona Port' }),
        'contain.text',
        '300 of 3,000 units',
      )
      twd.should(
        await screenDom.findByRole('article', { name: 'Lisbon Hub' }),
        'contain.text',
        '0 of 2,000 units',
      )
      // The usage of every card comes from the same two requests.
      expect(twd.getRequestCount('getWarehouses')).to.equal(1)
      expect(twd.getRequestCount('getAllStock')).to.equal(1)
    })

    it('should say there are no warehouses yet when the list is empty', async () => {
      await mockWarehouses([])
      await mockAllStock([])
      await twd.visit('/warehouses')
      await twd.waitForRequests(['getWarehouses', 'getAllStock'])

      twd.should(await screenDom.findByText('No warehouses yet'), 'be.visible')
    })

    it('should show an error when the warehouses fail and load them again on retry', async () => {
      await mockWarehouses([], 500)
      await mockAllStock(allStock)
      await twd.visit('/warehouses')
      await twd.waitForRequest('getWarehouses')

      twd.should(await screenDom.findByRole('alert'), 'contain.text', 'Could not load warehouses')

      await mockWarehouses([madrid])
      await mockAllStock(allStock)
      await userEvent.click(await screenDom.findByRole('button', { name: 'Retry' }))
      await twd.waitForRequests(['getWarehouses', 'getAllStock'])

      twd.should(await screenDom.findByRole('article', { name: 'Madrid Central' }), 'be.visible')
      expect(screenDom.queryByRole('alert')).to.equal(null)
    })

    it('should open a warehouse from its name', async () => {
      // The first matching rule wins and `/api/stock` also matches `/api/stock?warehouseId=1…`,
      // so the detail's stock goes first.
      await mockStock(madridStock)
      await mockWarehouses([madrid])
      await mockAllStock(allStock)
      await mockWarehouse(madrid)
      await twd.visit('/warehouses')
      await twd.waitForRequests(['getWarehouses', 'getAllStock'])

      await userEvent.click(await screenDom.findByRole('link', { name: 'Madrid Central' }))
      await twd.waitForRequests(['getWarehouse', 'getStock'])

      twd.should(
        await screenDom.findByRole('heading', { name: 'Madrid Central', level: 1 }),
        'be.visible',
      )
      await twd.url().should('contain.url', '/warehouses/1')
    })
  })
})
