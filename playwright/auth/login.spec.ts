import { type Page } from '@playwright/test'

import { expect, test } from '../support/test'

import { draftOrder, mockNotes, mockOrder, mockOrders } from '../orders/orders.mocks'
import { signInAs, users } from '../support/session'
import { mockTickets, openTicket } from '../tickets/tickets.mocks'
import { mockLogin, signOut } from './auth.mocks'

const fillCredentials = async (page: Page, email: string, password: string) => {
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('Password').fill(password)
}

test.describe('Login', () => {
  test.beforeEach(async ({ page }) => {
    await signOut(page)
  })

  test('should send a signed-out user to sign in and then to the page they asked for', async ({
    page,
  }) => {
    await page.goto('/orders/1001')

    await expect(page.getByRole('heading', { name: /Sign in/ })).toBeVisible()
    await expect(page).toHaveURL(/\/login\?redirect=%2Forders%2F1001/)

    const login = await mockLogin(page, users.admin)
    await mockOrder(page, draftOrder)
    await mockNotes(page, draftOrder.id, [])
    await fillCredentials(page, 'ana@backoffice.dev', 'demo1234')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect.poll(() => login.length).toBe(1)

    expect(login[0].postDataJSON()).toEqual({ email: 'ana@backoffice.dev', password: 'demo1234' })
    await expect(page.getByRole('heading', { name: /ORD-1001/, level: 1 })).toBeVisible()
    await expect(page).toHaveURL('/orders/1001')
  })

  test('should take each role to its own home page', async ({ page }) => {
    await page.goto('/login')
    await mockLogin(page, users.support)
    await mockTickets(page, [openTicket])

    await fillCredentials(page, 'sofia@backoffice.dev', 'demo1234')
    await page.getByRole('button', { name: 'Sign in' }).click()

    await expect(page).toHaveURL('/tickets')
    await expect(page.getByRole('button', { name: 'Account' })).toContainText('Sofia Marin')
  })

  test('should say when the email or the password is wrong and keep the email', async ({
    page,
  }) => {
    await page.goto('/login')
    const login = await mockLogin(page, { message: 'Wrong credentials' }, 401)

    await fillCredentials(page, 'ana@backoffice.dev', 'nope')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect.poll(() => login.length).toBe(1)

    await expect(page.getByRole('alert')).toContainText('Wrong email or password')
    await expect(page.getByLabel('Email')).toHaveValue('ana@backoffice.dev')
    await expect(page).toHaveURL(/\/login/)
  })

  test('should tell the user to try again when signing in fails for another reason', async ({
    page,
  }) => {
    await page.goto('/login')
    const login = await mockLogin(page, { message: 'boom' }, 500)

    await fillCredentials(page, 'ana@backoffice.dev', 'demo1234')
    await page.getByRole('button', { name: 'Sign in' }).click()
    await expect.poll(() => login.length).toBe(1)

    await expect(page.getByRole('alert')).toContainText('Could not sign in. Try again.')
  })

  test('should not send anything while the form is invalid', async ({ page }) => {
    await page.goto('/login')
    const login = await mockLogin(page, users.admin)

    await page.getByLabel('Email').fill('not-an-email')
    await page.getByRole('button', { name: 'Sign in' }).click()

    await expect(page.getByText('Enter a valid email')).toBeVisible()
    await expect(page.getByText('Enter your password')).toBeVisible()
    expect(login).toHaveLength(0)
  })

  test('should fill in a demo account', async ({ page }) => {
    await page.goto('/login')

    await page.getByRole('button', { name: 'Lena Vogel · Finance' }).click()

    await expect(page.getByLabel('Email')).toHaveValue('lena@backoffice.dev')
    await expect(page.getByLabel('Password')).toHaveValue('demo1234')
  })

  test('should ignore a redirect to another site', async ({ page }) => {
    await page.goto('/login?redirect=//evil.example.com')
    await mockLogin(page, users.admin)
    await mockOrders(page, [draftOrder])

    await fillCredentials(page, 'ana@backoffice.dev', 'demo1234')
    await page.getByRole('button', { name: 'Sign in' }).click()

    await expect(page.getByRole('row', { name: /ORD-1001/ })).toBeVisible()
    await expect(page).toHaveURL('/orders')
  })

  test('should skip the login page for a user who is already signed in', async ({ page }) => {
    await signInAs(page, users.admin)
    await mockOrders(page, [draftOrder])

    await page.goto('/login')

    await expect(page.getByRole('row', { name: /ORD-1001/ })).toBeVisible()
    await expect(page).toHaveURL('/orders')
  })
})
