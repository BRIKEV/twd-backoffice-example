import { expect, screenDom, screenDomGlobal, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

import { cardPayment, failedPayment, LIST_URL, mockPayments } from './payments.mocks'

describe('Payments', () => {
  beforeEach(async () => {
    twd.clearRequestMockRules()
    await signInAs(users.admin)
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  describe('List', () => {
    it('should show every payment with its invoice, customer, method, amount, date and status', async () => {
      await mockPayments([cardPayment, failedPayment], { url: LIST_URL })
      await twd.visit('/payments')
      await twd.waitForRequest('getPayments')

      const cardRow = await screenDom.findByRole('row', { name: /PAY-70037/ })
      twd.should(cardRow, 'contain.text', 'Ada Lovelace')
      twd.should(cardRow, 'contain.text', 'Card')
      twd.should(cardRow, 'contain.text', '€261.50')
      twd.should(cardRow, 'contain.text', '02 Mar 2026')
      twd.should(cardRow, 'contain.text', 'Completed')
      const invoiceLink = await screenDom.findByRole('link', { name: 'INV-2026-004' })
      twd.should(invoiceLink, 'have.attr', 'href', '/invoices/4')

      const failedRow = await screenDom.findByRole('row', { name: /PAY-70111/ })
      twd.should(failedRow, 'contain.text', 'PayPal')
      twd.should(failedRow, 'contain.text', 'Failed')
      twd.should(await screenDom.findByText('Showing 1–2 of 2 payments'), 'be.visible')
    })

    it('should search on the server and keep the term in the URL', async () => {
      await mockPayments([cardPayment, failedPayment])
      await twd.visit('/payments')
      await twd.waitForRequest('getPayments')

      await mockPayments([failedPayment], { url: `${LIST_URL}&q=PAY-70111` })
      await userEvent.type(await screenDom.findByLabelText('Search payments'), 'PAY-70111')
      await userEvent.click(await screenDom.findByRole('button', { name: 'Search' }))
      await twd.waitForRequest('getPayments')

      await twd.waitFor(() => {
        expect(screenDom.queryByRole('row', { name: /PAY-70037/ })).to.equal(null)
      })
      twd.should(await screenDom.findByRole('row', { name: /PAY-70111/ }), 'be.visible')
      await twd.url().should('contain.url', '/payments?search=PAY-70111')
    })

    it('should filter by method and status together', async () => {
      await mockPayments([cardPayment, failedPayment])
      await twd.visit('/payments')
      await twd.waitForRequest('getPayments')

      await mockPayments([failedPayment], { url: `${LIST_URL}&method=paypal` })
      await userEvent.click(await screenDom.findByRole('combobox', { name: 'Filter by method' }))
      await userEvent.click(await screenDomGlobal.findByRole('option', { name: 'PayPal' }))
      await twd.waitForRequest('getPayments')
      await twd.url().should('contain.url', '/payments?method=paypal')

      await mockPayments([failedPayment], { url: `${LIST_URL}&method=paypal&status=failed` })
      await userEvent.click(await screenDom.findByRole('combobox', { name: 'Filter by status' }))
      await userEvent.click(await screenDomGlobal.findByRole('option', { name: 'Failed' }))
      await twd.waitForRequest('getPayments')

      await twd.waitFor(() => {
        expect(screenDom.queryByRole('row', { name: /PAY-70037/ })).to.equal(null)
      })
      twd.should(await screenDom.findByRole('row', { name: /PAY-70111/ }), 'be.visible')
      await twd.url().should('contain.url', '/payments?method=paypal&status=failed')
    })

    it('should read the filters from the URL and move between pages', async () => {
      await mockPayments([cardPayment], {
        url: `${LIST_URL}&method=card&status=completed`,
        total: 15,
      })
      await twd.visit('/payments?method=card&status=completed')
      await twd.waitForRequest('getPayments')

      twd.should(
        await screenDom.findByRole('combobox', { name: 'Filter by method' }),
        'contain.text',
        'Card',
      )
      twd.should(
        await screenDom.findByRole('combobox', { name: 'Filter by status' }),
        'contain.text',
        'Completed',
      )

      await mockPayments([failedPayment], {
        url: '/api/payments?_page=2&_limit=10&_sort=paidAt&_order=desc&method=card&status=completed',
        total: 15,
      })
      await userEvent.click(await screenDom.findByRole('button', { name: 'Next' }))
      await twd.waitForRequest('getPayments')

      twd.should(await screenDom.findByText('Showing 11–15 of 15 payments'), 'be.visible')
      await twd.url().should('contain.url', '/payments?method=card&status=completed&page=2')
    })

    it('should say there are no payments yet when the list is empty', async () => {
      await mockPayments([])
      await twd.visit('/payments')
      await twd.waitForRequest('getPayments')

      twd.should(await screenDom.findByText('No payments yet'), 'be.visible')
      expect(screenDom.queryByRole('button', { name: 'Clear filters' })).to.equal(null)
    })

    it('should show an error when the list fails and load it again on retry', async () => {
      await mockPayments([], { status: 500 })
      await twd.visit('/payments')
      await twd.waitForRequest('getPayments')

      twd.should(await screenDom.findByRole('alert'), 'contain.text', 'Could not load payments')

      await mockPayments([cardPayment])
      await userEvent.click(await screenDom.findByRole('button', { name: 'Retry' }))
      await twd.waitForRequest('getPayments')

      twd.should(await screenDom.findByRole('row', { name: /PAY-70037/ }), 'be.visible')
      expect(screenDom.queryByRole('alert')).to.equal(null)
    })
  })
})
