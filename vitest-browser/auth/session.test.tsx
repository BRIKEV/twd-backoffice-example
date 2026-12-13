import { screen, waitFor, within } from '@testing-library/react'
import { describe, expect, it } from 'vite-plus/test'

import { session } from '@/features/auth/session'

import { draftOrder, mockOrders } from '../orders/orders.mocks'
import { mockApi } from '../support/api'
import { currentUrl, renderApp } from '../support/render'
import { signInAs, users } from '../support/session'
import { mockLogout } from './auth.mocks'

describe('Session', () => {
  it('should sign out from the account menu', async () => {
    await signInAs(users.admin)
    mockOrders([draftOrder])
    const logout = mockLogout()
    const { router, user } = renderApp('/orders')
    await waitFor(() => expect(screen.getByRole('row', { name: /ORD-1001/ })).toBeVisible())

    await user.click(screen.getByRole('button', { name: 'Account' }))
    const menu = await screen.findByRole('menu')
    expect(menu).toHaveTextContent('ana@backoffice.dev')
    expect(menu).toHaveTextContent('Admin')
    await user.click(within(menu).getByRole('menuitem', { name: 'Sign out' }))

    await waitFor(() => expect(screen.getByRole('heading', { name: /Sign in/ })).toBeVisible())
    expect(logout).toHaveLength(1)
    expect(currentUrl(router)).toBe('/login')
  })

  it('should ask the user to sign in again when the session expires', async () => {
    await signInAs(users.admin)
    mockOrders([draftOrder])
    const { router, user } = renderApp('/orders')
    await waitFor(() => expect(screen.getByRole('row', { name: /ORD-1001/ })).toBeVisible())

    // The session expires on the server while the user keeps working.
    mockApi({
      method: 'GET',
      url: '/api/orders',
      response: { message: 'Not signed in' },
      status: 401,
    })
    await user.click(screen.getByRole('combobox', { name: 'Filter by status' }))
    await user.click(await screen.findByRole('option', { name: 'Paid' }))

    await waitFor(() =>
      expect(screen.getByText('Your session has expired. Sign in again.')).toBeVisible(),
    )
    expect(currentUrl(router)).toBe('/login?redirect=%2Forders%3Fstatus%3Dpaid&expired=true')
  })

  it('should show an error when the session cannot be checked and check again on retry', async () => {
    mockApi({ method: 'GET', url: '/api/me', response: { message: 'boom' }, status: 500 })
    await session.refresh()
    const { user } = renderApp('/orders')

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not check your session')

    mockApi({ method: 'GET', url: '/api/me', response: users.admin })
    mockOrders([draftOrder])
    await user.click(screen.getByRole('button', { name: 'Retry' }))

    await waitFor(() => expect(screen.getByRole('row', { name: /ORD-1001/ })).toBeVisible())
  })
})
