import { expect, screenDom, twd } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { mockInvoices } from '@/features/invoices/tests/invoices.mocks'
import { draftOrder, mockNotes, mockOrder, mockOrders } from '@/features/orders/tests/orders.mocks'
import { inTransit, mockShipments } from '@/features/shipments/tests/shipments.mocks'
import { signInAs, users } from '@/testing/session'

const openDraft = async () => {
  await mockOrder(draftOrder)
  await mockNotes(draftOrder.id, [])
  await twd.visit('/orders/1001')
  await twd.waitForRequests(['getOrder', 'getNotes'])
  return screenDom.findByRole('heading', { name: /ORD-1001/, level: 1 })
}

describe('Roles', () => {
  beforeEach(() => {
    twd.clearRequestMockRules()
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  it('should show only the areas of the role in the sidebar', async () => {
    await signInAs(users.support)
    await mockOrders([draftOrder])
    await twd.visit('/orders')
    await twd.waitForRequest('getOrders')

    const nav = await screenDom.findByRole('navigation', { name: 'Main' })
    twd.should(nav, 'contain.text', 'Orders')
    twd.should(nav, 'contain.text', 'Tickets')
    twd.should(nav, 'not.contain.text', 'Invoices')
    twd.should(nav, 'not.contain.text', 'Products')
    twd.should(nav, 'not.contain.text', 'Shipments')
  })

  it('should not open a page outside the areas of the role', async () => {
    await signInAs(users.support)
    await mockInvoices([])

    await twd.visit('/invoices')

    twd.should(
      await screenDom.findByRole('heading', { name: "You don't have access to this page" }),
      'be.visible',
    )
    twd.should(await screenDom.findByText(/Your role \(Support\) cannot open it/), 'be.visible')
    expect(twd.getRequestCount('getInvoices')).to.equal(0)
  })

  it('should send each role from the root to its own home page', async () => {
    await signInAs(users.logistics)
    await mockShipments([inTransit])

    await twd.visit('/')
    await twd.waitForRequest('getShipments')

    await twd.url().should('eq', `${window.location.origin}/shipments`)
  })

  it('should let finance read orders without creating, changing or deleting them', async () => {
    await signInAs(users.finance)
    await mockOrders([draftOrder])
    await twd.visit('/orders')
    await twd.waitForRequest('getOrders')

    twd.should(await screenDom.findByRole('row', { name: /ORD-1001/ }), 'be.visible')
    expect(screenDom.queryByRole('link', { name: 'New order' })).to.equal(null)

    twd.should(await openDraft(), 'be.visible')
    expect(screenDom.queryByRole('button', { name: 'Submit order' })).to.equal(null)
    expect(screenDom.queryByRole('link', { name: 'Edit' })).to.equal(null)
    expect(screenDom.queryByRole('button', { name: 'Cancel order' })).to.equal(null)
    expect(screenDom.queryByRole('button', { name: 'Delete' })).to.equal(null)
  })

  it('should not let finance open the new order form', async () => {
    await signInAs(users.finance)

    await twd.visit('/orders/new')

    twd.should(
      await screenDom.findByRole('heading', { name: "You don't have access to this page" }),
      'be.visible',
    )
  })

  it('should let sales change a draft but not delete it', async () => {
    await signInAs(users.sales)

    twd.should(await openDraft(), 'be.visible')
    twd.should(await screenDom.findByRole('button', { name: 'Submit order' }), 'be.visible')
    twd.should(await screenDom.findByRole('link', { name: 'Edit' }), 'be.visible')
    expect(screenDom.queryByRole('button', { name: 'Delete' })).to.equal(null)
  })
})
