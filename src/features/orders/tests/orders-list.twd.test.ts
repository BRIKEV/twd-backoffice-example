import { expect, screenDom, screenDomGlobal, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

import {
  draftOrder,
  LIST_URL,
  mockNotes,
  mockOrder,
  mockOrders,
  pendingOrder,
  shippedOrder,
} from './orders.mocks'

describe('Orders list', () => {
  beforeEach(async () => {
    twd.clearRequestMockRules()
    await signInAs(users.admin)
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  it('should show every order with its customer, status, total and date', async () => {
    await mockOrders([draftOrder, shippedOrder])
    await twd.visit('/orders')
    await twd.waitForRequest('getOrders')

    const draftRow = await screenDom.findByRole('row', { name: /ORD-1001/ })
    twd.should(draftRow, 'contain.text', 'Ada Lovelace')
    twd.should(draftRow, 'contain.text', 'Draft')
    twd.should(draftRow, 'contain.text', '€588.00')
    twd.should(draftRow, 'contain.text', '02 Mar 2026')

    const shippedRow = await screenDom.findByRole('row', { name: /ORD-1002/ })
    twd.should(shippedRow, 'contain.text', 'Grace Hopper')
    twd.should(shippedRow, 'contain.text', 'Shipped')
    twd.should(shippedRow, 'contain.text', '€658.00')

    twd.should(await screenDom.findByText('Showing 1–2 of 2 orders'), 'be.visible')
  })

  it('should ask the server for the newest orders first, ten at a time', async () => {
    await mockOrders([draftOrder], { url: LIST_URL })
    await twd.visit('/orders')
    await twd.waitForRequest('getOrders')

    twd.should(await screenDom.findByRole('row', { name: /ORD-1001/ }), 'be.visible')
  })

  it('should search on the server and keep the term in the URL', async () => {
    await mockOrders([draftOrder, shippedOrder])
    await twd.visit('/orders')
    await twd.waitForRequest('getOrders')

    await mockOrders([draftOrder], { url: `${LIST_URL}&q=ada` })
    await userEvent.type(await screenDom.findByLabelText('Search orders'), 'ada')
    await userEvent.click(await screenDom.findByRole('button', { name: 'Search' }))
    await twd.waitForRequest('getOrders')

    await twd.waitFor(() => {
      expect(screenDom.queryByRole('row', { name: /ORD-1002/ })).to.equal(null)
    })
    twd.should(await screenDom.findByRole('row', { name: /ORD-1001/ }), 'be.visible')
    await twd.url().should('contain.url', '/orders?search=ada')
  })

  it('should filter by status', async () => {
    await mockOrders([draftOrder, shippedOrder, pendingOrder])
    await twd.visit('/orders')
    await twd.waitForRequest('getOrders')

    await mockOrders([shippedOrder], { url: `${LIST_URL}&status=shipped` })
    await userEvent.click(await screenDom.findByRole('combobox', { name: 'Filter by status' }))
    await userEvent.click(await screenDomGlobal.findByRole('option', { name: 'Shipped' }))
    await twd.waitForRequest('getOrders')

    await twd.waitFor(() => {
      expect(screenDom.queryByRole('row', { name: /ORD-1001/ })).to.equal(null)
    })
    twd.should(await screenDom.findByRole('row', { name: /ORD-1002/ }), 'be.visible')
    await twd.url().should('contain.url', '/orders?status=shipped')
  })

  it('should read the filters from the URL when the page is opened', async () => {
    await mockOrders([pendingOrder], { url: `${LIST_URL}&q=grace&status=pending` })
    await twd.visit('/orders?search=grace&status=pending')
    await twd.waitForRequest('getOrders')

    twd.should(await screenDom.findByRole('row', { name: /ORD-1003/ }), 'be.visible')
    twd.should(await screenDom.findByLabelText('Search orders'), 'have.value', 'grace')
    twd.should(
      await screenDom.findByRole('combobox', { name: 'Filter by status' }),
      'contain.text',
      'Pending',
    )
  })

  it('should move between pages', async () => {
    await mockOrders([draftOrder], { total: 25 })
    await twd.visit('/orders')
    await twd.waitForRequest('getOrders')

    twd.should(await screenDom.findByText('Page 1 of 3'), 'be.visible')
    twd.should(await screenDom.findByRole('button', { name: 'Previous' }), 'be.disabled')

    await mockOrders([shippedOrder], {
      url: '/api/orders?_page=2&_limit=10',
      total: 25,
    })
    await userEvent.click(await screenDom.findByRole('button', { name: 'Next' }))
    await twd.waitForRequest('getOrders')

    twd.should(await screenDom.findByText('Page 2 of 3'), 'be.visible')
    twd.should(await screenDom.findByText('Showing 11–20 of 25 orders'), 'be.visible')
    twd.should(await screenDom.findByRole('row', { name: /ORD-1002/ }), 'be.visible')
    await twd.url().should('contain.url', '/orders?page=2')
  })

  it('should say there are no orders yet when the list is empty', async () => {
    await mockOrders([])
    await twd.visit('/orders')
    await twd.waitForRequest('getOrders')

    twd.should(await screenDom.findByText('No orders yet'), 'be.visible')
    expect(screenDom.queryByRole('button', { name: 'Clear filters' })).to.equal(null)
  })

  it('should offer to clear the filters when nothing matches them', async () => {
    await mockOrders([])
    await twd.visit('/orders?status=cancelled')
    await twd.waitForRequest('getOrders')

    twd.should(await screenDom.findByText('No orders match your filters'), 'be.visible')

    await mockOrders([draftOrder], { url: LIST_URL })
    await userEvent.click(await screenDom.findByRole('button', { name: 'Clear filters' }))
    await twd.waitForRequest('getOrders')

    twd.should(await screenDom.findByRole('row', { name: /ORD-1001/ }), 'be.visible')
  })

  it('should show an error when the list fails and load it again on retry', async () => {
    await mockOrders([], { status: 500 })
    await twd.visit('/orders')
    await twd.waitForRequest('getOrders')

    twd.should(await screenDom.findByRole('alert'), 'contain.text', 'Could not load orders')

    await mockOrders([draftOrder])
    await userEvent.click(await screenDom.findByRole('button', { name: 'Retry' }))
    await twd.waitForRequest('getOrders')

    twd.should(await screenDom.findByRole('row', { name: /ORD-1001/ }), 'be.visible')
    expect(screenDom.queryByRole('alert')).to.equal(null)
  })

  it('should open an order from its number', async () => {
    await mockOrders([draftOrder])
    await mockOrder(draftOrder)
    await mockNotes(draftOrder.id, [])
    await twd.visit('/orders')
    await twd.waitForRequest('getOrders')

    await userEvent.click(await screenDom.findByRole('link', { name: 'ORD-1001' }))
    await twd.waitForRequests(['getOrder', 'getNotes'])

    twd.should(await screenDom.findByRole('heading', { name: /ORD-1001/, level: 1 }), 'be.visible')
    await twd.url().should('contain.url', '/orders/1001')
  })
})
