import { draftOrder, mockNotes, mockOrder, mockOrders } from '../orders/orders.mocks'
import { signInAs, users } from '../../support/session'
import { inTransit, mockInvoices, mockShipments } from './auth.mocks'

const openDraft = () => {
  mockOrder(draftOrder)
  mockNotes(draftOrder.id, [])
  cy.visit('/orders/1001')
  cy.wait(['@getOrder', '@getNotes'])
  return cy.findByRole('heading', { name: /ORD-1001/, level: 1 })
}

describe('Roles', () => {
  it('should show only the areas of the role in the sidebar', () => {
    signInAs(users.support)
    mockOrders([draftOrder])
    cy.visit('/orders')
    cy.wait('@getOrders')

    cy.findByRole('navigation', { name: 'Main' })
      .should('contain.text', 'Orders')
      .and('contain.text', 'Tickets')
      .and('not.contain.text', 'Invoices')
      .and('not.contain.text', 'Products')
      .and('not.contain.text', 'Shipments')
  })

  it('should not open a page outside the areas of the role', () => {
    signInAs(users.support)
    mockInvoices([])

    cy.visit('/invoices')

    cy.findByRole('heading', { name: "You don't have access to this page" }).should('be.visible')
    cy.findByText(/Your role \(Support\) cannot open it/).should('be.visible')
    cy.get('@getInvoices.all').should('have.length', 0)
  })

  it('should send each role from the root to its own home page', () => {
    signInAs(users.logistics)
    mockShipments([inTransit])

    cy.visit('/')
    cy.wait('@getShipments')

    cy.url().should('eq', `${Cypress.config('baseUrl')}/shipments`)
  })

  it('should let finance read orders without creating, changing or deleting them', () => {
    signInAs(users.finance)
    mockOrders([draftOrder])
    cy.visit('/orders')

    cy.findByRole('row', { name: /ORD-1001/ }).should('be.visible')
    cy.findByRole('link', { name: 'New order' }).should('not.exist')

    openDraft().should('be.visible')
    cy.findByRole('button', { name: 'Submit order' }).should('not.exist')
    cy.findByRole('link', { name: 'Edit' }).should('not.exist')
    cy.findByRole('button', { name: 'Cancel order' }).should('not.exist')
    cy.findByRole('button', { name: 'Delete' }).should('not.exist')
  })

  it('should not let finance open the new order form', () => {
    signInAs(users.finance)

    cy.visit('/orders/new')

    cy.findByRole('heading', { name: "You don't have access to this page" }).should('be.visible')
  })

  it('should let sales change a draft but not delete it', () => {
    signInAs(users.sales)

    openDraft().should('be.visible')
    cy.findByRole('button', { name: 'Submit order' }).should('be.visible')
    cy.findByRole('link', { name: 'Edit' }).should('be.visible')
    cy.findByRole('button', { name: 'Delete' }).should('not.exist')
  })
})
