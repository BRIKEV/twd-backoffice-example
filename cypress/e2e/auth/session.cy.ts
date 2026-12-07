import { draftOrder, mockOrders } from '../orders/orders.mocks'
import { mockApi } from '../../support/api'
import { signInAs, users } from '../../support/session'
import { mockLogout } from './auth.mocks'

describe('Session', () => {
  it('should sign out from the account menu', () => {
    signInAs(users.admin)
    mockOrders([draftOrder])
    mockLogout()
    cy.visit('/orders')
    cy.wait('@getOrders')

    cy.findByRole('button', { name: 'Account' }).click()
    cy.findByRole('menu').should('contain.text', 'ana@backoffice.dev').and('contain.text', 'Admin')
    cy.findByRole('menuitem', { name: 'Sign out' }).click()
    cy.wait('@logout')

    cy.findByRole('heading', { name: /Sign in/ }).should('be.visible')
    cy.url().should('eq', `${Cypress.config('baseUrl')}/login`)
  })

  it('should ask the user to sign in again when the session expires', () => {
    signInAs(users.admin)
    mockOrders([draftOrder])
    cy.visit('/orders')
    cy.wait('@getOrders')

    // The session expires on the server while the user keeps working.
    mockApi('getOrders', {
      method: 'GET',
      url: '/api/orders',
      response: { message: 'Not signed in' },
      status: 401,
    })
    // Through the app, without a reload, like TWD's client-side visit.
    cy.findByRole('combobox', { name: 'Filter by status' }).click()
    cy.findByRole('option', { name: 'Paid' }).click()
    cy.wait('@getOrders')

    cy.findByText('Your session has expired. Sign in again.').should('be.visible')
    cy.location().should((location) => {
      expect(location.pathname + location.search).to.equal(
        '/login?redirect=%2Forders%3Fstatus%3Dpaid&expired=true',
      )
    })
  })

  it('should show an error when the session cannot be checked and check again on retry', () => {
    mockApi('getMe', { method: 'GET', url: '/api/me', response: { message: 'boom' }, status: 500 })
    cy.visit('/orders')
    cy.wait('@getMe')

    cy.findByRole('alert').should('contain.text', 'Could not check your session')

    signInAs(users.admin)
    mockOrders([draftOrder])
    cy.findByRole('button', { name: 'Retry' }).click()

    cy.findByRole('row', { name: /ORD-1001/ }).should('be.visible')
  })
})
