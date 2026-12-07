import { signInAs, users } from '../../support/session'
import {
  delivered,
  inTransit,
  labelCreated,
  LIST_URL,
  mockShipment,
  mockShipments,
} from './shipments.mocks'

describe('Shipments', () => {
  beforeEach(() => {
    signInAs(users.admin)
  })

  describe('List', () => {
    it('should show the newest shipments first with order, customer, carrier, status and date', () => {
      mockShipments([labelCreated, delivered], { url: LIST_URL })
      cy.visit('/shipments')
      cy.wait('@getShipments')

      cy.findByRole('row', { name: /DHL8800000/ })
        .should('contain.text', 'ORD-1001')
        .and('contain.text', 'Margaret Hamilton')
        .and('contain.text', 'DHL')
        .and('contain.text', 'Label created')
        .and('contain.text', '27 Jan 2026')
      cy.findByRole('row', { name: /UPS8800913/ }).should('contain.text', 'Delivered')
      cy.findByRole('link', { name: 'ORD-1003' }).should('have.attr', 'href', '/orders/1003')
      cy.findByText('Showing 1–2 of 2 shipments').should('be.visible')
    })

    it('should search on the server and keep the term in the URL', () => {
      mockShipments([labelCreated, delivered])
      cy.visit('/shipments')
      cy.wait('@getShipments')

      mockShipments([delivered], { url: `${LIST_URL}&q=UPS88` })
      cy.findByLabelText('Search shipments').type('UPS88')
      cy.findByRole('button', { name: 'Search' }).click()
      cy.wait('@getShipments')

      cy.findByRole('row', { name: /DHL8800000/ }).should('not.exist')
      cy.findByRole('row', { name: /UPS8800913/ }).should('be.visible')
      cy.location('search').should('eq', '?search=UPS88')
    })

    it('should filter by carrier and by status', () => {
      mockShipments([labelCreated, delivered, inTransit])
      cy.visit('/shipments')
      cy.wait('@getShipments')

      mockShipments([delivered, inTransit], { url: `${LIST_URL}&carrier=UPS` })
      cy.findByRole('combobox', { name: 'Filter by carrier' }).click()
      cy.findByRole('option', { name: 'UPS' }).click()
      cy.wait('@getShipments')
      cy.location('search').should('eq', '?carrier=UPS')

      mockShipments([delivered], { url: `${LIST_URL}&carrier=UPS&status=delivered` })
      cy.findByRole('combobox', { name: 'Filter by status' }).click()
      cy.findByRole('option', { name: 'Delivered' }).click()
      cy.wait('@getShipments')

      cy.findByRole('row', { name: /SEU8801826/ }).should('not.exist')
      cy.findByRole('row', { name: /UPS8800913/ }).should('be.visible')
      cy.location('search').should('eq', '?carrier=UPS&status=delivered')
    })

    it('should read the filters from the URL when the page is opened', () => {
      mockShipments([inTransit], { url: `${LIST_URL}&q=grace&carrier=SEUR&status=in_transit` })
      cy.visit('/shipments?search=grace&carrier=SEUR&status=in_transit')
      cy.wait('@getShipments')

      cy.findByRole('row', { name: /SEU8801826/ }).should('be.visible')
      cy.findByLabelText('Search shipments').should('have.value', 'grace')
      cy.findByRole('combobox', { name: 'Filter by carrier' }).should('contain.text', 'SEUR')
      cy.findByRole('combobox', { name: 'Filter by status' }).should('contain.text', 'In transit')
    })

    it('should move between pages', () => {
      mockShipments([labelCreated], { total: 21 })
      cy.visit('/shipments')
      cy.wait('@getShipments')

      cy.findByText('Page 1 of 3').should('be.visible')
      mockShipments([delivered], { url: '/api/shipments?_page=2&_limit=10', total: 21 })
      cy.findByRole('button', { name: 'Next' }).click()
      cy.wait('@getShipments')

      cy.findByText('Showing 11–20 of 21 shipments').should('be.visible')
      cy.findByRole('row', { name: /UPS8800913/ }).should('be.visible')
      cy.location('search').should('eq', '?page=2')
    })

    it('should say there are no shipments and offer to clear the filters', () => {
      mockShipments([])
      cy.visit('/shipments?carrier=Correos')
      cy.wait('@getShipments')

      cy.findByText('No shipments match your filters').should('be.visible')

      mockShipments([], { url: LIST_URL })
      cy.findByRole('button', { name: 'Clear filters' }).click()
      cy.wait('@getShipments')

      cy.findByText('No shipments yet').should('be.visible')
      cy.findByRole('button', { name: 'Clear filters' }).should('not.exist')
    })

    it('should show an error when the list fails and load it again on retry', () => {
      mockShipments([], { status: 500 })
      cy.visit('/shipments')
      cy.wait('@getShipments')

      cy.findByRole('alert').should('contain.text', 'Could not load shipments')

      mockShipments([labelCreated])
      cy.findByRole('button', { name: 'Retry' }).click()
      cy.wait('@getShipments')

      cy.findByRole('row', { name: /DHL8800000/ }).should('be.visible')
      cy.findByRole('alert').should('not.exist')
    })

    it('should open a shipment from its tracking number', () => {
      mockShipments([labelCreated])
      mockShipment(labelCreated)
      cy.visit('/shipments')
      cy.wait('@getShipments')

      cy.findByRole('link', { name: 'DHL8800000' }).click()
      cy.wait('@getShipment')

      cy.findByRole('heading', { name: /DHL8800000/, level: 1 }).should('be.visible')
      cy.location('pathname').should('eq', '/shipments/1')
    })
  })
})
