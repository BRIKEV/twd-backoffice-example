import { signInAs, users } from '../../support/session'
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
  beforeEach(() => {
    signInAs(users.admin)
  })

  it('should show every order with its customer, status, total and date', () => {
    mockOrders([draftOrder, shippedOrder])
    cy.visit('/orders')
    cy.wait('@getOrders')

    cy.findByRole('row', { name: /ORD-1001/ })
      .should('contain.text', 'Ada Lovelace')
      .and('contain.text', 'Draft')
      .and('contain.text', '€588.00')
      .and('contain.text', '02 Mar 2026')

    cy.findByRole('row', { name: /ORD-1002/ })
      .should('contain.text', 'Grace Hopper')
      .and('contain.text', 'Shipped')
      .and('contain.text', '€658.00')

    cy.findByText('Showing 1–2 of 2 orders').should('be.visible')
  })

  it('should ask the server for the newest orders first, ten at a time', () => {
    mockOrders([draftOrder], { url: LIST_URL })
    cy.visit('/orders')
    cy.wait('@getOrders')

    cy.findByRole('row', { name: /ORD-1001/ }).should('be.visible')
  })

  it('should search on the server and keep the term in the URL', () => {
    mockOrders([draftOrder, shippedOrder])
    cy.visit('/orders')
    cy.wait('@getOrders')

    mockOrders([draftOrder], { url: `${LIST_URL}&q=ada` })
    cy.findByLabelText('Search orders').type('ada')
    cy.findByRole('button', { name: 'Search' }).click()
    cy.wait('@getOrders')

    cy.findByRole('row', { name: /ORD-1002/ }).should('not.exist')
    cy.findByRole('row', { name: /ORD-1001/ }).should('be.visible')
    cy.location('search').should('eq', '?search=ada')
  })

  it('should filter by status', () => {
    mockOrders([draftOrder, shippedOrder, pendingOrder])
    cy.visit('/orders')
    cy.wait('@getOrders')

    mockOrders([shippedOrder], { url: `${LIST_URL}&status=shipped` })
    cy.findByRole('combobox', { name: 'Filter by status' }).click()
    cy.findByRole('option', { name: 'Shipped' }).click()
    cy.wait('@getOrders')

    cy.findByRole('row', { name: /ORD-1001/ }).should('not.exist')
    cy.findByRole('row', { name: /ORD-1002/ }).should('be.visible')
    cy.location('search').should('eq', '?status=shipped')
  })

  it('should read the filters from the URL when the page is opened', () => {
    mockOrders([pendingOrder], { url: `${LIST_URL}&q=grace&status=pending` })
    cy.visit('/orders?search=grace&status=pending')
    cy.wait('@getOrders')

    cy.findByRole('row', { name: /ORD-1003/ }).should('be.visible')
    cy.findByLabelText('Search orders').should('have.value', 'grace')
    cy.findByRole('combobox', { name: 'Filter by status' }).should('contain.text', 'Pending')
  })

  it('should move between pages', () => {
    mockOrders([draftOrder], { total: 25 })
    cy.visit('/orders')
    cy.wait('@getOrders')

    cy.findByText('Page 1 of 3').should('be.visible')
    cy.findByRole('button', { name: 'Previous' }).should('be.disabled')

    mockOrders([shippedOrder], { url: '/api/orders?_page=2&_limit=10', total: 25 })
    cy.findByRole('button', { name: 'Next' }).click()
    cy.wait('@getOrders')

    cy.findByText('Page 2 of 3').should('be.visible')
    cy.findByText('Showing 11–20 of 25 orders').should('be.visible')
    cy.findByRole('row', { name: /ORD-1002/ }).should('be.visible')
    cy.location('search').should('eq', '?page=2')
  })

  it('should say there are no orders yet when the list is empty', () => {
    mockOrders([])
    cy.visit('/orders')
    cy.wait('@getOrders')

    cy.findByText('No orders yet').should('be.visible')
    cy.findByRole('button', { name: 'Clear filters' }).should('not.exist')
  })

  it('should offer to clear the filters when nothing matches them', () => {
    mockOrders([])
    cy.visit('/orders?status=cancelled')
    cy.wait('@getOrders')

    cy.findByText('No orders match your filters').should('be.visible')

    mockOrders([draftOrder], { url: LIST_URL })
    cy.findByRole('button', { name: 'Clear filters' }).click()
    cy.wait('@getOrders')

    cy.findByRole('row', { name: /ORD-1001/ }).should('be.visible')
  })

  it('should show an error when the list fails and load it again on retry', () => {
    mockOrders([], { status: 500 })
    cy.visit('/orders')
    cy.wait('@getOrders')

    cy.findByRole('alert').should('contain.text', 'Could not load orders')

    mockOrders([draftOrder])
    cy.findByRole('button', { name: 'Retry' }).click()
    cy.wait('@getOrders')

    cy.findByRole('row', { name: /ORD-1001/ }).should('be.visible')
    cy.findByRole('alert').should('not.exist')
  })

  it('should open an order from its number', () => {
    mockOrders([draftOrder])
    mockOrder(draftOrder)
    mockNotes(draftOrder.id, [])
    cy.visit('/orders')
    cy.wait('@getOrders')

    cy.findByRole('link', { name: 'ORD-1001' }).click()
    cy.wait(['@getOrder', '@getNotes'])

    cy.findByRole('heading', { name: /ORD-1001/, level: 1 }).should('be.visible')
    cy.location('pathname').should('eq', '/orders/1001')
  })
})
