import { screenDom, screenDomGlobal, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { session } from '@/features/auth/session'
import { draftOrder, mockOrders } from '@/features/orders/tests/orders.mocks'
import { signInAs, users } from '@/testing/session'

describe('Session', () => {
  beforeEach(() => {
    twd.clearRequestMockRules()
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  it('should sign out from the account menu', async () => {
    await signInAs(users.admin)
    await mockOrders([draftOrder])
    await twd.mockRequest('logout', {
      method: 'POST',
      url: '/api/logout',
      response: null,
      status: 204,
    })
    await twd.visit('/orders')
    await twd.waitForRequest('getOrders')

    await userEvent.click(await screenDom.findByRole('button', { name: 'Account' }))
    const menu = await screenDomGlobal.findByRole('menu')
    twd.should(menu, 'contain.text', 'ana@backoffice.dev')
    twd.should(menu, 'contain.text', 'Admin')
    await userEvent.click(await screenDomGlobal.findByRole('menuitem', { name: 'Sign out' }))
    await twd.waitForRequest('logout')

    twd.should(await screenDom.findByRole('heading', { name: /Sign in/ }), 'be.visible')
    await twd.url().should('eq', `${window.location.origin}/login`)
  })

  it('should ask the user to sign in again when the session expires', async () => {
    await signInAs(users.admin)
    await mockOrders([draftOrder])
    await twd.visit('/orders')
    await twd.waitForRequest('getOrders')

    // The session expires on the server while the user keeps working.
    await twd.mockRequest('getOrders', {
      method: 'GET',
      url: '/api/orders',
      response: { message: 'Not signed in' },
      status: 401,
    })
    await twd.visit('/orders?status=paid')
    await twd.waitForRequest('getOrders')

    twd.should(await screenDom.findByText('Your session has expired. Sign in again.'), 'be.visible')
    await twd.url().should('contain.url', '/login?redirect=%2Forders%3Fstatus%3Dpaid&expired=true')
  })

  it('should show an error when the session cannot be checked and check again on retry', async () => {
    await twd.mockRequest('getMe', {
      method: 'GET',
      url: '/api/me',
      response: { message: 'boom' },
      status: 500,
    })
    void session.refresh()
    await twd.waitForRequest('getMe')
    await twd.visit('/orders')

    twd.should(await screenDom.findByRole('alert'), 'contain.text', 'Could not check your session')

    await twd.mockRequest('getMe', { method: 'GET', url: '/api/me', response: users.admin })
    await mockOrders([draftOrder])
    await userEvent.click(await screenDom.findByRole('button', { name: 'Retry' }))

    twd.should(await screenDom.findByRole('row', { name: /ORD-1001/ }), 'be.visible')
  })
})
