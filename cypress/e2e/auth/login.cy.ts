import { draftOrder, mockNotes, mockOrder, mockOrders } from '../orders/orders.mocks'
import { signInAs, users } from '../../support/session'
import { mockTickets, openTicket } from '../tickets/tickets.mocks'
import { mockLogin, signOut } from './auth.mocks'

const fillCredentials = (email: string, password: string) => {
  cy.findByLabelText('Email').type(email)
  cy.findByLabelText('Password').type(password)
}

describe('Login', () => {
  beforeEach(() => {
    signOut()
  })

  it('should send a signed-out user to sign in and then to the page they asked for', () => {
    cy.visit('/orders/1001')

    cy.findByRole('heading', { name: /Sign in/ }).should('be.visible')
    cy.location().should((location) => {
      expect(location.pathname + location.search).to.equal('/login?redirect=%2Forders%2F1001')
    })

    mockLogin(users.admin)
    mockOrder(draftOrder)
    mockNotes(draftOrder.id, [])
    fillCredentials('ana@backoffice.dev', 'demo1234')
    cy.findByRole('button', { name: 'Sign in' }).click()

    cy.wait('@login')
      .its('request.body')
      .should('deep.equal', { email: 'ana@backoffice.dev', password: 'demo1234' })
    cy.wait(['@getOrder', '@getNotes'])
    cy.findByRole('heading', { name: /ORD-1001/, level: 1 }).should('be.visible')
    cy.url().should('eq', `${Cypress.config('baseUrl')}/orders/1001`)
  })

  it('should take each role to its own home page', () => {
    cy.visit('/login')
    mockLogin(users.support)
    mockTickets([openTicket])

    fillCredentials('sofia@backoffice.dev', 'demo1234')
    cy.findByRole('button', { name: 'Sign in' }).click()
    cy.wait(['@login', '@getTickets'])

    cy.url().should('eq', `${Cypress.config('baseUrl')}/tickets`)
    cy.findByRole('button', { name: 'Account' }).should('contain.text', 'Sofia Marin')
  })

  it('should say when the email or the password is wrong and keep the email', () => {
    cy.visit('/login')
    mockLogin({ message: 'Wrong credentials' }, 401)

    fillCredentials('ana@backoffice.dev', 'nope')
    cy.findByRole('button', { name: 'Sign in' }).click()
    cy.wait('@login')

    cy.findByRole('alert').should('contain.text', 'Wrong email or password')
    cy.findByLabelText('Email').should('have.value', 'ana@backoffice.dev')
    cy.location('pathname').should('eq', '/login')
  })

  it('should tell the user to try again when signing in fails for another reason', () => {
    cy.visit('/login')
    mockLogin({ message: 'boom' }, 500)

    fillCredentials('ana@backoffice.dev', 'demo1234')
    cy.findByRole('button', { name: 'Sign in' }).click()
    cy.wait('@login')

    cy.findByRole('alert').should('contain.text', 'Could not sign in. Try again.')
  })

  it('should not send anything while the form is invalid', () => {
    cy.visit('/login')
    mockLogin(users.admin)

    cy.findByLabelText('Email').type('not-an-email')
    cy.findByRole('button', { name: 'Sign in' }).click()

    cy.findByText('Enter a valid email').should('be.visible')
    cy.findByText('Enter your password').should('be.visible')
    cy.get('@login.all').should('have.length', 0)
  })

  it('should fill in a demo account', () => {
    cy.visit('/login')

    cy.findByRole('button', { name: 'Lena Vogel · Finance' }).click()

    cy.findByLabelText('Email').should('have.value', 'lena@backoffice.dev')
    cy.findByLabelText('Password').should('have.value', 'demo1234')
  })

  it('should ignore a redirect to another site', () => {
    cy.visit('/login?redirect=//evil.example.com')
    mockLogin(users.admin)
    mockOrders([draftOrder])

    fillCredentials('ana@backoffice.dev', 'demo1234')
    cy.findByRole('button', { name: 'Sign in' }).click()
    cy.wait(['@login', '@getOrders'])

    cy.url().should('eq', `${Cypress.config('baseUrl')}/orders`)
  })

  it('should skip the login page for a user who is already signed in', () => {
    signInAs(users.admin)
    mockOrders([draftOrder])

    cy.visit('/login')
    cy.wait('@getOrders')

    cy.url().should('eq', `${Cypress.config('baseUrl')}/orders`)
  })
})
