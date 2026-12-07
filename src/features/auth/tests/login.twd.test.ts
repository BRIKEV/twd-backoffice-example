import { expect, screenDom, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { draftOrder, mockNotes, mockOrder, mockOrders } from '@/features/orders/tests/orders.mocks'
import { mockTickets, openTicket } from '@/features/tickets/tests/tickets.mocks'
import { signInAs, signOut, users } from '@/testing/session'

const mockLogin = (response: unknown, status = 200) =>
  twd.mockRequest('login', { method: 'POST', url: '/api/login', response, status })

const fillCredentials = async (email: string, password: string) => {
  await userEvent.type(await screenDom.findByLabelText('Email'), email)
  await userEvent.type(await screenDom.findByLabelText('Password'), password)
}

describe('Login', () => {
  beforeEach(async () => {
    twd.clearRequestMockRules()
    await signOut()
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  it('should send a signed-out user to sign in and then to the page they asked for', async () => {
    await twd.visit('/orders/1001')

    twd.should(await screenDom.findByRole('heading', { name: /Sign in/ }), 'be.visible')
    await twd.url().should('contain.url', '/login?redirect=%2Forders%2F1001')

    await mockLogin(users.admin)
    await mockOrder(draftOrder)
    await mockNotes(draftOrder.id, [])
    await fillCredentials('ana@backoffice.dev', 'demo1234')
    await userEvent.click(await screenDom.findByRole('button', { name: 'Sign in' }))
    const login = await twd.waitForRequest('login')

    expect(login.request).to.deep.equal({ email: 'ana@backoffice.dev', password: 'demo1234' })
    await twd.waitForRequests(['getOrder', 'getNotes'])
    twd.should(await screenDom.findByRole('heading', { name: /ORD-1001/, level: 1 }), 'be.visible')
    await twd.url().should('eq', `${window.location.origin}/orders/1001`)
  })

  it('should take each role to its own home page', async () => {
    await twd.visit('/login')
    await mockLogin(users.support)
    await mockTickets([openTicket])

    await fillCredentials('sofia@backoffice.dev', 'demo1234')
    await userEvent.click(await screenDom.findByRole('button', { name: 'Sign in' }))
    await twd.waitForRequests(['login', 'getTickets'])

    await twd.url().should('eq', `${window.location.origin}/tickets`)
    twd.should(
      await screenDom.findByRole('button', { name: 'Account' }),
      'contain.text',
      'Sofia Marin',
    )
  })

  it('should say when the email or the password is wrong and keep the email', async () => {
    await twd.visit('/login')
    await mockLogin({ message: 'Wrong credentials' }, 401)

    await fillCredentials('ana@backoffice.dev', 'nope')
    await userEvent.click(await screenDom.findByRole('button', { name: 'Sign in' }))
    await twd.waitForRequest('login')

    twd.should(await screenDom.findByRole('alert'), 'contain.text', 'Wrong email or password')
    twd.should(await screenDom.findByLabelText('Email'), 'have.value', 'ana@backoffice.dev')
    await twd.url().should('contain.url', '/login')
  })

  it('should tell the user to try again when signing in fails for another reason', async () => {
    await twd.visit('/login')
    await mockLogin({ message: 'boom' }, 500)

    await fillCredentials('ana@backoffice.dev', 'demo1234')
    await userEvent.click(await screenDom.findByRole('button', { name: 'Sign in' }))
    await twd.waitForRequest('login')

    twd.should(await screenDom.findByRole('alert'), 'contain.text', 'Could not sign in. Try again.')
  })

  it('should not send anything while the form is invalid', async () => {
    await twd.visit('/login')
    await mockLogin(users.admin)

    await userEvent.type(await screenDom.findByLabelText('Email'), 'not-an-email')
    await userEvent.click(await screenDom.findByRole('button', { name: 'Sign in' }))

    twd.should(await screenDom.findByText('Enter a valid email'), 'be.visible')
    twd.should(await screenDom.findByText('Enter your password'), 'be.visible')
    expect(twd.getRequestCount('login')).to.equal(0)
  })

  it('should fill in a demo account', async () => {
    await twd.visit('/login')

    await userEvent.click(await screenDom.findByRole('button', { name: 'Lena Vogel · Finance' }))

    twd.should(await screenDom.findByLabelText('Email'), 'have.value', 'lena@backoffice.dev')
    twd.should(await screenDom.findByLabelText('Password'), 'have.value', 'demo1234')
  })

  it('should ignore a redirect to another site', async () => {
    await twd.visit('/login?redirect=//evil.example.com', true)
    await mockLogin(users.admin)
    await mockOrders([draftOrder])

    await fillCredentials('ana@backoffice.dev', 'demo1234')
    await userEvent.click(await screenDom.findByRole('button', { name: 'Sign in' }))
    await twd.waitForRequests(['login', 'getOrders'])

    await twd.url().should('eq', `${window.location.origin}/orders`)
  })

  it('should skip the login page for a user who is already signed in', async () => {
    await signInAs(users.admin)
    await mockOrders([draftOrder])

    await twd.visit('/login')
    await twd.waitForRequest('getOrders')

    await twd.url().should('eq', `${window.location.origin}/orders`)
  })
})
