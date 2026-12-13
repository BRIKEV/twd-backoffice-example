import { screen, waitFor } from '@testing-library/react'
import { describe, expect, it } from 'vite-plus/test'

import { draftOrder, mockNotes, mockOrder, mockOrders } from '../orders/orders.mocks'
import { currentUrl, renderApp } from '../support/render'
import { signInAs, users } from '../support/session'
import { inTransit, mockInvoices, mockShipments } from './auth.mocks'

const mockDraft = () => {
  mockOrder(draftOrder)
  mockNotes(draftOrder.id, [])
}

const draftHeading = () => screen.findByRole('heading', { name: /ORD-1001/, level: 1 })

describe('Roles', () => {
  it('should show only the areas of the role in the sidebar', async () => {
    await signInAs(users.support)
    mockOrders([draftOrder])
    renderApp('/orders')
    await waitFor(() => expect(screen.getByRole('row', { name: /ORD-1001/ })).toBeVisible())

    const nav = screen.getByRole('navigation', { name: 'Main' })
    expect(nav).toHaveTextContent('Orders')
    expect(nav).toHaveTextContent('Tickets')
    expect(nav).not.toHaveTextContent('Invoices')
    expect(nav).not.toHaveTextContent('Products')
    expect(nav).not.toHaveTextContent('Shipments')
  })

  it('should not open a page outside the areas of the role', async () => {
    await signInAs(users.support)
    const invoices = mockInvoices([])

    renderApp('/invoices')

    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: "You don't have access to this page" }),
      ).toBeVisible(),
    )
    expect(screen.getByText(/Your role \(Support\) cannot open it/)).toBeVisible()
    expect(invoices).toHaveLength(0)
  })

  it('should send each role from the root to its own home page', async () => {
    await signInAs(users.logistics)
    mockShipments([inTransit])

    const { router } = renderApp('/')

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'Shipments', level: 1 })).toBeVisible(),
    )
    expect(currentUrl(router)).toBe('/shipments')
  })

  it('should let finance read orders without creating, changing or deleting them', async () => {
    await signInAs(users.finance)
    mockOrders([draftOrder])
    mockDraft()
    const { user } = renderApp('/orders')

    await waitFor(() => expect(screen.getByRole('row', { name: /ORD-1001/ })).toBeVisible())
    expect(screen.queryByRole('link', { name: 'New order' })).toBeNull()

    await user.click(screen.getByRole('link', { name: 'ORD-1001' }))
    expect(await draftHeading()).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Submit order' })).toBeNull()
    expect(screen.queryByRole('link', { name: 'Edit' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Cancel order' })).toBeNull()
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
  })

  it('should not let finance open the new order form', async () => {
    await signInAs(users.finance)

    renderApp('/orders/new')

    await waitFor(() =>
      expect(
        screen.getByRole('heading', { name: "You don't have access to this page" }),
      ).toBeVisible(),
    )
  })

  it('should let sales change a draft but not delete it', async () => {
    await signInAs(users.sales)
    mockDraft()

    renderApp('/orders/1001')

    expect(await draftHeading()).toBeVisible()
    await waitFor(() => expect(screen.getByRole('button', { name: 'Submit order' })).toBeVisible())
    expect(screen.getByRole('link', { name: 'Edit' })).toBeVisible()
    expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
  })
})
