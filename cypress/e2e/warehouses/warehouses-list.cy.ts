import { signInAs, users } from '../../support/session'
import {
  allStock,
  barcelona,
  lisbon,
  madrid,
  madridStock,
  mockAllStock,
  mockStock,
  mockWarehouse,
  mockWarehouses,
} from './warehouses.mocks'

describe('Warehouses', () => {
  beforeEach(() => {
    signInAs(users.admin)
  })

  describe('List', () => {
    it('should show a card per warehouse with its location and how full it is', () => {
      mockWarehouses([barcelona, lisbon, madrid])
      mockAllStock(allStock)
      cy.visit('/warehouses')
      cy.wait(['@getWarehouses', '@getAllStock'])

      cy.findByRole('article', { name: 'Madrid Central' })
        .should('contain.text', 'MAD-1 · Madrid, Spain')
        .and('contain.text', '1,234 of 5,000 units')
      cy.findByRole('progressbar', { name: 'Madrid Central capacity' })
        .should('have.attr', 'aria-valuenow', '25')
        .and('have.attr', 'aria-valuetext', '1,234 of 5,000 units')

      cy.findByRole('article', { name: 'Barcelona Port' }).should(
        'contain.text',
        '300 of 3,000 units',
      )
      cy.findByRole('article', { name: 'Lisbon Hub' }).should('contain.text', '0 of 2,000 units')
      // The usage of every card comes from the same two requests.
      cy.get('@getWarehouses.all').should('have.length', 1)
      cy.get('@getAllStock.all').should('have.length', 1)
    })

    it('should say there are no warehouses yet when the list is empty', () => {
      mockWarehouses([])
      mockAllStock([])
      cy.visit('/warehouses')
      cy.wait(['@getWarehouses', '@getAllStock'])

      cy.findByText('No warehouses yet').should('be.visible')
    })

    it('should show an error when the warehouses fail and load them again on retry', () => {
      mockWarehouses([], 500)
      mockAllStock(allStock)
      cy.visit('/warehouses')
      cy.wait('@getWarehouses')

      cy.findByRole('alert').should('contain.text', 'Could not load warehouses')

      mockWarehouses([madrid])
      mockAllStock(allStock)
      cy.findByRole('button', { name: 'Retry' }).click()
      cy.wait(['@getWarehouses', '@getAllStock'])

      cy.findByRole('article', { name: 'Madrid Central' }).should('be.visible')
      cy.findByRole('alert').should('not.exist')
    })

    it('should open a warehouse from its name', () => {
      // The newest intercept wins and `/api/stock` also matches `/api/stock?warehouseId=1…`,
      // so the detail's stock goes last.
      mockWarehouses([madrid])
      mockAllStock(allStock)
      mockWarehouse(madrid)
      mockStock(madridStock)
      cy.visit('/warehouses')
      cy.wait(['@getWarehouses', '@getAllStock'])

      cy.findByRole('link', { name: 'Madrid Central' }).click()
      cy.wait(['@getWarehouse', '@getStock'])

      cy.findByRole('heading', { name: 'Madrid Central', level: 1 }).should('be.visible')
      cy.location('pathname').should('eq', '/warehouses/1')
    })
  })
})
