import { screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import { currentUrl, renderApp } from '../support/render'
import { signInAs, users } from '../support/session'
import { cardPayment, failedPayment, LIST_URL, mockPayments } from './payments.mocks'

describe('Payments', () => {
  beforeEach(async () => {
    await signInAs(users.admin)
  })

  describe('List', () => {
    it('should show every payment with its invoice, customer, method, amount, date and status', async () => {
      mockPayments([cardPayment, failedPayment], { url: LIST_URL })
      renderApp('/payments')

      const cardRow = await screen.findByRole('row', { name: /PAY-70037/ })
      expect(cardRow).toHaveTextContent('Ada Lovelace')
      expect(cardRow).toHaveTextContent('Card')
      expect(cardRow).toHaveTextContent('€261.50')
      expect(cardRow).toHaveTextContent('02 Mar 2026')
      expect(cardRow).toHaveTextContent('Completed')
      expect(screen.getByRole('link', { name: 'INV-2026-004' })).toHaveAttribute(
        'href',
        '/invoices/4',
      )

      const failedRow = screen.getByRole('row', { name: /PAY-70111/ })
      expect(failedRow).toHaveTextContent('PayPal')
      expect(failedRow).toHaveTextContent('Failed')
      expect(screen.getByText('Showing 1–2 of 2 payments')).toBeVisible()
    })

    it('should search on the server and keep the term in the URL', async () => {
      mockPayments([cardPayment, failedPayment])
      const { router, user } = renderApp('/payments')
      await waitFor(() => expect(screen.getByRole('row', { name: /PAY-70037/ })).toBeVisible())

      mockPayments([failedPayment], { url: `${LIST_URL}&q=PAY-70111` })
      await user.type(screen.getByLabelText('Search payments'), 'PAY-70111')
      await user.click(screen.getByRole('button', { name: 'Search' }))

      await waitFor(() => expect(screen.queryByRole('row', { name: /PAY-70037/ })).toBeNull())
      expect(screen.getByRole('row', { name: /PAY-70111/ })).toBeVisible()
      expect(currentUrl(router)).toBe('/payments?search=PAY-70111')
    })

    it('should filter by method and status together', async () => {
      mockPayments([cardPayment, failedPayment])
      const { router, user } = renderApp('/payments')
      await waitFor(() => expect(screen.getByRole('row', { name: /PAY-70037/ })).toBeVisible())

      mockPayments([failedPayment], { url: `${LIST_URL}&method=paypal` })
      await user.click(screen.getByRole('combobox', { name: 'Filter by method' }))
      await user.click(await screen.findByRole('option', { name: 'PayPal' }))
      await waitFor(() => expect(screen.queryByRole('row', { name: /PAY-70037/ })).toBeNull())
      expect(currentUrl(router)).toBe('/payments?method=paypal')

      const byBoth = mockPayments([failedPayment], {
        url: `${LIST_URL}&method=paypal&status=failed`,
      })
      await user.click(screen.getByRole('combobox', { name: 'Filter by status' }))
      await user.click(await screen.findByRole('option', { name: 'Failed' }))

      // The rows are the same as before, so wait for the request the status filter sends.
      await waitFor(() => expect(byBoth).not.toHaveLength(0))
      expect(screen.queryByRole('row', { name: /PAY-70037/ })).toBeNull()
      expect(screen.getByRole('row', { name: /PAY-70111/ })).toBeVisible()
      expect(currentUrl(router)).toBe('/payments?method=paypal&status=failed')
    })

    it('should read the filters from the URL and move between pages', async () => {
      mockPayments([cardPayment], {
        url: `${LIST_URL}&method=card&status=completed`,
        total: 15,
      })
      const { router, user } = renderApp('/payments?method=card&status=completed')

      await waitFor(() => expect(screen.getByRole('row', { name: /PAY-70037/ })).toBeVisible())
      expect(screen.getByRole('combobox', { name: 'Filter by method' })).toHaveTextContent('Card')
      expect(screen.getByRole('combobox', { name: 'Filter by status' })).toHaveTextContent(
        'Completed',
      )

      mockPayments([failedPayment], {
        url: '/api/payments?_page=2&_limit=10&_sort=paidAt&_order=desc&method=card&status=completed',
        total: 15,
      })
      await user.click(screen.getByRole('button', { name: 'Next' }))

      await waitFor(() => expect(screen.getByText('Showing 11–15 of 15 payments')).toBeVisible())
      expect(currentUrl(router)).toBe('/payments?method=card&status=completed&page=2')
    })

    it('should say there are no payments yet when the list is empty', async () => {
      mockPayments([])
      renderApp('/payments')

      await waitFor(() => expect(screen.getByText('No payments yet')).toBeVisible())
      expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull()
    })

    it('should show an error when the list fails and load it again on retry', async () => {
      mockPayments([], { status: 500 })
      const { user } = renderApp('/payments')

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not load payments')

      mockPayments([cardPayment])
      await user.click(screen.getByRole('button', { name: 'Retry' }))

      await waitFor(() => expect(screen.getByRole('row', { name: /PAY-70037/ })).toBeVisible())
      expect(screen.queryByRole('alert')).toBeNull()
    })
  })
})
