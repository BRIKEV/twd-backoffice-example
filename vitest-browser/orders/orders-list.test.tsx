import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import { currentUrl, renderApp } from '../support/render'
import { signInAs, users } from '../support/session'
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
    await signInAs(users.admin)
  })

  it('should show every order with its customer, status, total and date', async () => {
    mockOrders([draftOrder, shippedOrder])
    renderApp('/orders')

    const draftRow = await screen.findByRole('row', { name: /ORD-1001/ })
    expect(draftRow).toHaveTextContent('Ada Lovelace')
    expect(draftRow).toHaveTextContent('Draft')
    expect(draftRow).toHaveTextContent('€588.00')
    expect(draftRow).toHaveTextContent('02 Mar 2026')

    const shippedRow = await screen.findByRole('row', { name: /ORD-1002/ })
    expect(shippedRow).toHaveTextContent('Grace Hopper')
    expect(shippedRow).toHaveTextContent('Shipped')
    expect(shippedRow).toHaveTextContent('€658.00')

    await waitFor(() => expect(screen.getByText('Showing 1–2 of 2 orders')).toBeVisible())
  })

  it('should ask the server for the newest orders first, ten at a time', async () => {
    const requests = mockOrders([draftOrder], { url: LIST_URL })
    renderApp('/orders')

    await waitFor(() => expect(screen.getByRole('row', { name: /ORD-1001/ })).toBeVisible())
    expect(requests).not.toHaveLength(0)
  })

  it('should search on the server and keep the term in the URL', async () => {
    mockOrders([draftOrder, shippedOrder])
    const { router, user } = renderApp('/orders')
    await waitFor(() => expect(screen.getByRole('row', { name: /ORD-1002/ })).toBeVisible())

    mockOrders([draftOrder], { url: `${LIST_URL}&q=ada` })
    await user.type(screen.getByLabelText('Search orders'), 'ada')
    await user.click(screen.getByRole('button', { name: 'Search' }))

    await waitFor(() => expect(screen.queryByRole('row', { name: /ORD-1002/ })).toBeNull())
    expect(screen.getByRole('row', { name: /ORD-1001/ })).toBeVisible()
    expect(currentUrl(router)).toBe('/orders?search=ada')
  })

  it('should filter by status', async () => {
    mockOrders([draftOrder, shippedOrder, pendingOrder])
    const { router, user } = renderApp('/orders')
    await waitFor(() => expect(screen.getByRole('row', { name: /ORD-1001/ })).toBeVisible())

    mockOrders([shippedOrder], { url: `${LIST_URL}&status=shipped` })
    await user.click(screen.getByRole('combobox', { name: 'Filter by status' }))
    await user.click(await screen.findByRole('option', { name: 'Shipped' }))

    await waitFor(() => expect(screen.queryByRole('row', { name: /ORD-1001/ })).toBeNull())
    expect(screen.getByRole('row', { name: /ORD-1002/ })).toBeVisible()
    expect(currentUrl(router)).toBe('/orders?status=shipped')
  })

  it('should read the filters from the URL when the page is opened', async () => {
    mockOrders([pendingOrder], { url: `${LIST_URL}&q=grace&status=pending` })
    renderApp('/orders?search=grace&status=pending')

    await waitFor(() => expect(screen.getByRole('row', { name: /ORD-1003/ })).toBeVisible())
    expect(screen.getByLabelText('Search orders')).toHaveValue('grace')
    expect(screen.getByRole('combobox', { name: 'Filter by status' })).toHaveTextContent('Pending')
  })

  it('should move between pages', async () => {
    mockOrders([draftOrder], { total: 25 })
    const { router, user } = renderApp('/orders')

    await waitFor(() => expect(screen.getByText('Page 1 of 3')).toBeVisible())
    expect(screen.getByRole('button', { name: 'Previous' })).toBeDisabled()

    mockOrders([shippedOrder], { url: '/api/orders?_page=2&_limit=10', total: 25 })
    await user.click(screen.getByRole('button', { name: 'Next' }))

    await waitFor(() => expect(screen.getByText('Page 2 of 3')).toBeVisible())
    expect(screen.getByText('Showing 11–20 of 25 orders')).toBeVisible()
    await waitFor(() => expect(screen.getByRole('row', { name: /ORD-1002/ })).toBeVisible())
    expect(currentUrl(router)).toBe('/orders?page=2')
  })

  it('should say there are no orders yet when the list is empty', async () => {
    mockOrders([])
    renderApp('/orders')

    await waitFor(() => expect(screen.getByText('No orders yet')).toBeVisible())
    expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull()
  })

  it('should offer to clear the filters when nothing matches them', async () => {
    mockOrders([])
    const { user } = renderApp('/orders?status=cancelled')

    await waitFor(() => expect(screen.getByText('No orders match your filters')).toBeVisible())

    mockOrders([draftOrder], { url: LIST_URL })
    await user.click(screen.getByRole('button', { name: 'Clear filters' }))

    await waitFor(() => expect(screen.getByRole('row', { name: /ORD-1001/ })).toBeVisible())
  })

  it('should show an error when the list fails and load it again on retry', async () => {
    mockOrders([], { status: 500 })
    const { user } = renderApp('/orders')

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not load orders')

    mockOrders([draftOrder])
    await user.click(screen.getByRole('button', { name: 'Retry' }))

    await waitFor(() => expect(screen.getByRole('row', { name: /ORD-1001/ })).toBeVisible())
    expect(screen.queryByRole('alert')).toBeNull()
  })

  it('should open an order from its number', async () => {
    mockOrders([draftOrder])
    mockOrder(draftOrder)
    mockNotes(draftOrder.id, [])
    const { router, user } = renderApp('/orders')

    await user.click(await screen.findByRole('link', { name: 'ORD-1001' }))

    const heading = await screen.findByRole('heading', { name: /ORD-1001/, level: 1 })
    expect(within(heading).getByText(/ORD-1001/)).toBeVisible()
    expect(currentUrl(router)).toBe('/orders/1001')
  })
})
