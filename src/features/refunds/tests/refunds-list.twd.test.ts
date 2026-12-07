import { expect, screenDom, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

import {
  approvedRefund,
  LIST_URL,
  mockRefunds,
  rejectedRefund,
  requestedRefund,
} from './refunds.mocks'

describe('Refunds', () => {
  beforeEach(async () => {
    twd.clearRequestMockRules()
    await signInAs(users.admin)
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  describe('List', () => {
    it('should show every refund with its order, customer, amount, reason, date and status', async () => {
      await mockRefunds([requestedRefund, approvedRefund], { url: LIST_URL })
      await twd.visit('/refunds')
      await twd.waitForRequest('getRefunds')

      const row = await screenDom.findByRole('row', { name: /REF-21/ })
      twd.should(row, 'contain.text', 'ORD-1010')
      twd.should(row, 'contain.text', 'Ada Lovelace')
      twd.should(row, 'contain.text', '€249.00')
      twd.should(row, 'contain.text', 'Item arrived damaged')
      twd.should(row, 'contain.text', '02 Mar 2026')
      twd.should(row, 'contain.text', 'Requested')
      const orderLink = await screenDom.findByRole('link', { name: 'ORD-1011' })
      twd.should(orderLink, 'have.attr', 'href', '/orders/1011')
      twd.should(await screenDom.findByText('Showing 1–2 of 2 refunds'), 'be.visible')
    })

    it('should filter by status with the tabs and keep it in the URL', async () => {
      await mockRefunds([requestedRefund, approvedRefund])
      await twd.visit('/refunds')
      await twd.waitForRequest('getRefunds')

      twd.should(
        await screenDom.findByRole('tab', { name: 'All' }),
        'have.attr',
        'aria-selected',
        'true',
      )
      await mockRefunds([approvedRefund], { url: `${LIST_URL}&status=approved` })
      await userEvent.click(await screenDom.findByRole('tab', { name: 'Approved' }))
      await twd.waitForRequest('getRefunds')

      await twd.waitFor(() => {
        expect(screenDom.queryByRole('row', { name: /REF-21/ })).to.equal(null)
      })
      twd.should(await screenDom.findByRole('row', { name: /REF-22/ }), 'be.visible')
      twd.should(
        await screenDom.findByRole('tab', { name: 'Approved' }),
        'have.attr',
        'aria-selected',
        'true',
      )
      await twd.url().should('contain.url', '/refunds?status=approved')
    })

    it('should search within the selected tab and read both from the URL', async () => {
      await mockRefunds([rejectedRefund], { url: `${LIST_URL}&status=rejected` })
      await twd.visit('/refunds?status=rejected')
      await twd.waitForRequest('getRefunds')

      twd.should(
        await screenDom.findByRole('tab', { name: 'Rejected' }),
        'have.attr',
        'aria-selected',
        'true',
      )
      await mockRefunds([rejectedRefund], { url: `${LIST_URL}&q=alan&status=rejected` })
      await userEvent.type(await screenDom.findByLabelText('Search refunds'), 'alan')
      await userEvent.click(await screenDom.findByRole('button', { name: 'Search' }))
      await twd.waitForRequest('getRefunds')

      twd.should(await screenDom.findByRole('row', { name: /REF-23/ }), 'be.visible')
      await twd.url().should('contain.url', '/refunds?search=alan&status=rejected')
    })

    it('should move between pages', async () => {
      await mockRefunds([requestedRefund], { total: 11 })
      await twd.visit('/refunds')
      await twd.waitForRequest('getRefunds')

      twd.should(await screenDom.findByText('Page 1 of 2'), 'be.visible')
      await mockRefunds([approvedRefund], {
        url: '/api/refunds?_page=2&_limit=10',
        total: 11,
      })
      await userEvent.click(await screenDom.findByRole('button', { name: 'Next' }))
      await twd.waitForRequest('getRefunds')

      twd.should(await screenDom.findByText('Showing 11–11 of 11 refunds'), 'be.visible')
      twd.should(await screenDom.findByRole('row', { name: /REF-22/ }), 'be.visible')
      await twd.url().should('contain.url', '/refunds?page=2')
    })

    it('should offer to clear the filters when nothing matches them', async () => {
      await mockRefunds([])
      await twd.visit('/refunds?status=refunded')
      await twd.waitForRequest('getRefunds')

      twd.should(await screenDom.findByText('No refunds match your filters'), 'be.visible')

      await mockRefunds([requestedRefund], { url: LIST_URL })
      await userEvent.click(await screenDom.findByRole('button', { name: 'Clear filters' }))
      await twd.waitForRequest('getRefunds')

      twd.should(await screenDom.findByRole('row', { name: /REF-21/ }), 'be.visible')
    })

    it('should show an error when the list fails and load it again on retry', async () => {
      await mockRefunds([], { status: 500 })
      await twd.visit('/refunds')
      await twd.waitForRequest('getRefunds')

      twd.should(await screenDom.findByRole('alert'), 'contain.text', 'Could not load refunds')

      await mockRefunds([requestedRefund])
      await userEvent.click(await screenDom.findByRole('button', { name: 'Retry' }))
      await twd.waitForRequest('getRefunds')

      twd.should(await screenDom.findByRole('row', { name: /REF-21/ }), 'be.visible')
      expect(screenDom.queryByRole('alert')).to.equal(null)
    })
  })
})
