import { screen, waitFor } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import { draftOrder, mockNotes, mockOrder, mockOrders } from '../orders/orders.mocks'
import { currentUrl, renderApp } from '../support/render'
import { signInAs, signOut, users } from '../support/session'
import { mockLogin, mockTickets, openTicket } from './auth.mocks'

const fillCredentials = async (user: UserEvent, email: string, password: string) => {
  await user.type(await screen.findByLabelText('Email'), email)
  await user.type(await screen.findByLabelText('Password'), password)
}

describe('Login', () => {
  beforeEach(async () => {
    await signOut()
  })

  it('should send a signed-out user to sign in and then to the page they asked for', async () => {
    const { router, user } = renderApp('/orders/1001')

    await waitFor(() => expect(screen.getByRole('heading', { name: /Sign in/ })).toBeVisible())
    expect(currentUrl(router)).toBe('/login?redirect=%2Forders%2F1001')

    const login = mockLogin(users.admin)
    mockOrder(draftOrder)
    mockNotes(draftOrder.id, [])
    await fillCredentials(user, 'ana@backoffice.dev', 'demo1234')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    await waitFor(() =>
      expect(screen.getByRole('heading', { name: /ORD-1001/, level: 1 })).toBeVisible(),
    )
    expect(login).toHaveLength(1)
    expect(login[0].body).toEqual({ email: 'ana@backoffice.dev', password: 'demo1234' })
    expect(currentUrl(router)).toBe('/orders/1001')
  })

  it('should take each role to its own home page', async () => {
    const { router, user } = renderApp('/login')
    mockLogin(users.support)
    mockTickets([openTicket])

    await fillCredentials(user, 'sofia@backoffice.dev', 'demo1234')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('button', { name: 'Account' })).toHaveTextContent('Sofia Marin')
    expect(currentUrl(router)).toBe('/tickets')
  })

  it('should say when the email or the password is wrong and keep the email', async () => {
    const { router, user } = renderApp('/login')
    mockLogin({ message: 'Wrong credentials' }, 401)

    await fillCredentials(user, 'ana@backoffice.dev', 'nope')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Wrong email or password')
    expect(screen.getByLabelText('Email')).toHaveValue('ana@backoffice.dev')
    expect(currentUrl(router)).toMatch(/^\/login/)
  })

  it('should tell the user to try again when signing in fails for another reason', async () => {
    const { user } = renderApp('/login')
    mockLogin({ message: 'boom' }, 500)

    await fillCredentials(user, 'ana@backoffice.dev', 'demo1234')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Could not sign in. Try again.')
  })

  it('should not send anything while the form is invalid', async () => {
    const { user } = renderApp('/login')
    const login = mockLogin(users.admin)

    await user.type(await screen.findByLabelText('Email'), 'not-an-email')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    await waitFor(() => expect(screen.getByText('Enter a valid email')).toBeVisible())
    expect(screen.getByText('Enter your password')).toBeVisible()
    expect(login).toHaveLength(0)
  })

  it('should fill in a demo account', async () => {
    const { user } = renderApp('/login')

    await user.click(await screen.findByRole('button', { name: 'Lena Vogel · Finance' }))

    expect(screen.getByLabelText('Email')).toHaveValue('lena@backoffice.dev')
    expect(screen.getByLabelText('Password')).toHaveValue('demo1234')
  })

  it('should ignore a redirect to another site', async () => {
    const { router, user } = renderApp('/login?redirect=//evil.example.com')
    mockLogin(users.admin)
    mockOrders([draftOrder])

    await fillCredentials(user, 'ana@backoffice.dev', 'demo1234')
    await user.click(screen.getByRole('button', { name: 'Sign in' }))

    await waitFor(() => expect(screen.getByRole('row', { name: /ORD-1001/ })).toBeVisible())
    expect(currentUrl(router)).toBe('/orders')
  })

  it('should skip the login page for a user who is already signed in', async () => {
    await signInAs(users.admin)
    mockOrders([draftOrder])

    const { router } = renderApp('/login')

    await waitFor(() => expect(screen.getByRole('row', { name: /ORD-1001/ })).toBeVisible())
    expect(currentUrl(router)).toBe('/orders')
  })
})
