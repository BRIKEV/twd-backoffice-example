import { screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import { currentUrl, renderApp } from '../support/render'
import { signInAs, users } from '../support/session'
import {
  approvedRefund,
  LIST_URL,
  mockRefunds,
  rejectedRefund,
  requestedRefund,
} from './refunds.mocks'

describe('Refunds', () => {
  beforeEach(async () => {
    await signInAs(users.admin)
  })

  describe('List', () => {
    it('should show every refund with its order, customer, amount, reason, date and status', async () => {
      mockRefunds([requestedRefund, approvedRefund], { url: LIST_URL })
      renderApp('/refunds')

      const row = await screen.findByRole('row', { name: /REF-21/ })
      expect(row).toHaveTextContent('ORD-1010')
      expect(row).toHaveTextContent('Ada Lovelace')
      expect(row).toHaveTextContent('€249.00')
      expect(row).toHaveTextContent('Item arrived damaged')
      expect(row).toHaveTextContent('02 Mar 2026')
      expect(row).toHaveTextContent('Requested')
      expect(screen.getByRole('link', { name: 'ORD-1011' })).toHaveAttribute('href', '/orders/1011')
      expect(screen.getByText('Showing 1–2 of 2 refunds')).toBeVisible()
    })

    it('should filter by status with the tabs and keep it in the URL', async () => {
      mockRefunds([requestedRefund, approvedRefund])
      const { router, user } = renderApp('/refunds')
      await waitFor(() => expect(screen.getByRole('row', { name: /REF-21/ })).toBeVisible())

      expect(screen.getByRole('tab', { name: 'All' })).toHaveAttribute('aria-selected', 'true')
      mockRefunds([approvedRefund], { url: `${LIST_URL}&status=approved` })
      await user.click(screen.getByRole('tab', { name: 'Approved' }))

      await waitFor(() => expect(screen.queryByRole('row', { name: /REF-21/ })).toBeNull())
      expect(screen.getByRole('row', { name: /REF-22/ })).toBeVisible()
      expect(screen.getByRole('tab', { name: 'Approved' })).toHaveAttribute('aria-selected', 'true')
      expect(currentUrl(router)).toBe('/refunds?status=approved')
    })

    it('should search within the selected tab and read both from the URL', async () => {
      mockRefunds([rejectedRefund], { url: `${LIST_URL}&status=rejected` })
      const { router, user } = renderApp('/refunds?status=rejected')
      await waitFor(() => expect(screen.getByRole('row', { name: /REF-23/ })).toBeVisible())

      expect(screen.getByRole('tab', { name: 'Rejected' })).toHaveAttribute('aria-selected', 'true')
      const searched = mockRefunds([rejectedRefund], {
        url: `${LIST_URL}&q=alan&status=rejected`,
      })
      await user.type(screen.getByLabelText('Search refunds'), 'alan')
      await user.click(screen.getByRole('button', { name: 'Search' }))

      // The search finds the same refund, so wait for the request it sends.
      await waitFor(() => expect(searched).not.toHaveLength(0))
      await waitFor(() => expect(screen.getByRole('row', { name: /REF-23/ })).toBeVisible())
      expect(currentUrl(router)).toBe('/refunds?search=alan&status=rejected')
    })

    it('should move between pages', async () => {
      mockRefunds([requestedRefund], { total: 11 })
      const { router, user } = renderApp('/refunds')

      await waitFor(() => expect(screen.getByText('Page 1 of 2')).toBeVisible())
      mockRefunds([approvedRefund], { url: '/api/refunds?_page=2&_limit=10', total: 11 })
      await user.click(screen.getByRole('button', { name: 'Next' }))

      await waitFor(() => expect(screen.getByText('Showing 11–11 of 11 refunds')).toBeVisible())
      await waitFor(() => expect(screen.getByRole('row', { name: /REF-22/ })).toBeVisible())
      expect(currentUrl(router)).toBe('/refunds?page=2')
    })

    it('should offer to clear the filters when nothing matches them', async () => {
      mockRefunds([])
      const { user } = renderApp('/refunds?status=refunded')

      await waitFor(() => expect(screen.getByText('No refunds match your filters')).toBeVisible())

      mockRefunds([requestedRefund], { url: LIST_URL })
      await user.click(screen.getByRole('button', { name: 'Clear filters' }))

      await waitFor(() => expect(screen.getByRole('row', { name: /REF-21/ })).toBeVisible())
    })

    it('should show an error when the list fails and load it again on retry', async () => {
      mockRefunds([], { status: 500 })
      const { user } = renderApp('/refunds')

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not load refunds')

      mockRefunds([requestedRefund])
      await user.click(screen.getByRole('button', { name: 'Retry' }))

      await waitFor(() => expect(screen.getByRole('row', { name: /REF-21/ })).toBeVisible())
      expect(screen.queryByRole('alert')).toBeNull()
    })
  })
})
