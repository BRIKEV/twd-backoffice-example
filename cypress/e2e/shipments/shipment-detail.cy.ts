import type { Shipment } from '../../../src/features/shipments/types'
import { mockApi } from '../../support/api'
import { signInAs, users } from '../../support/session'
import { delivered, inTransit, labelCreated, mockShipment } from './shipments.mocks'

const openShipment = (shipment: Shipment) => {
  mockShipment(shipment)
  cy.visit(`/shipments/${shipment.id}`)
  cy.wait('@getShipment')
}

const mockTrack = (shipment: Shipment, response: Partial<Shipment>, status = 200) =>
  mockApi('trackShipment', {
    method: 'PATCH',
    url: `/api/shipments/${shipment.id}`,
    response: status === 200 ? { ...shipment, ...response } : { message: 'Carrier down' },
    status,
  })

describe('Shipments', () => {
  beforeEach(() => {
    signInAs(users.admin)
  })

  describe('Detail', () => {
    it('should show the shipment and its tracking history in order', () => {
      openShipment(delivered)

      cy.findByRole('heading', { name: /UPS8800913/, level: 1 }).should('contain.text', 'Delivered')
      cy.findByText('UPS · Ada Lovelace').should('be.visible')
      cy.findByRole('link', { name: 'ORD-1003' }).should('have.attr', 'href', '/orders/1003')

      cy.findByRole('list', { name: 'Tracking history' })
        .find('li')
        .should('have.length', 3)
        .then((steps) => {
          expect(steps[0]).to.contain.text('Label created')
          expect(steps[0]).to.contain.text('Madrid warehouse · 02 Jan 2026, 09:00')
          expect(steps[1]).to.contain.text('Zaragoza hub')
          expect(steps[2]).to.contain.text('Customer address · 02 Jan 2026, 23:30')
        })
      cy.findByRole('button', { name: /^Mark/ }).should('not.exist')
    })

    it('should mark a new shipment in transit from the Zaragoza hub', () => {
      openShipment(labelCreated)
      const event = {
        status: 'in_transit',
        location: 'Zaragoza hub',
        at: '2026-01-28T08:00:00.000Z',
      }
      mockTrack(labelCreated, {
        status: 'in_transit',
        events: [...labelCreated.events, event as Shipment['events'][number]],
      })

      cy.findByRole('button', { name: 'Mark in transit' }).click()

      cy.wait('@trackShipment')
        .its('request.body')
        .then((body) => {
          expect(body.status).to.equal('in_transit')
          expect(body.events).to.have.length(2)
          expect(body.events[0]).to.deep.equal(labelCreated.events[0])
          expect(body.events[1]).to.deep.include({
            status: 'in_transit',
            location: 'Zaragoza hub',
          })
          expect(body.events[1].at).to.be.a('string')
        })
      cy.findByText('DHL8800000 is now in transit').should('be.visible')
      cy.findByRole('heading', { name: /DHL8800000/, level: 1 }).should(
        'contain.text',
        'In transit',
      )
      cy.findByRole('button', { name: 'Mark delivered' }).should('be.visible')
      cy.findByRole('button', { name: 'Mark returned' }).should('be.visible')
    })

    it('should mark a shipment in transit as delivered at the customer address', () => {
      openShipment(inTransit)
      mockTrack(inTransit, { status: 'delivered' })

      cy.findByRole('button', { name: 'Mark delivered' }).click()

      cy.wait('@trackShipment')
        .its('request.body')
        .then((body) => {
          expect(body.status).to.equal('delivered')
          expect(body.events).to.have.length(3)
          expect(body.events[2]).to.deep.include({
            status: 'delivered',
            location: 'Customer address',
          })
        })
      cy.findByText('SEU8801826 is now delivered').should('be.visible')
    })

    it('should mark a shipment in transit as returned to the Madrid warehouse', () => {
      openShipment(inTransit)
      mockTrack(inTransit, { status: 'returned' })

      cy.findByRole('button', { name: 'Mark returned' }).click()

      cy.wait('@trackShipment')
        .its('request.body')
        .then((body) => {
          expect(body.status).to.equal('returned')
          expect(body.events[2]).to.deep.include({
            status: 'returned',
            location: 'Madrid warehouse',
          })
        })
      cy.findByRole('heading', { name: /SEU8801826/, level: 1 }).should('contain.text', 'Returned')
      cy.findByRole('button', { name: /^Mark/ }).should('not.exist')
    })

    it('should keep the status and tell the user when the update fails', () => {
      openShipment(labelCreated)
      mockTrack(labelCreated, {}, 502)

      cy.findByRole('button', { name: 'Mark in transit' }).click()
      cy.wait('@trackShipment')

      cy.findByText('Could not update DHL8800000').should('be.visible')
      cy.findByRole('heading', { name: /DHL8800000/, level: 1 }).should(
        'contain.text',
        'Label created',
      )
    })

    it('should say the shipment does not exist when the server answers 404', () => {
      mockShipment(labelCreated, 404)
      cy.visit('/shipments/1')
      cy.wait('@getShipment')

      cy.findByRole('heading', { name: 'Shipment not found' }).should('be.visible')
      cy.findByRole('link', { name: 'Back to shipments' }).should('be.visible')
    })

    it('should show an error for any other failure and load it again on retry', () => {
      mockShipment(labelCreated, 500)
      cy.visit('/shipments/1')
      cy.wait('@getShipment')

      cy.findByRole('alert').should('contain.text', 'Could not load the shipment')

      mockShipment(labelCreated)
      cy.findByRole('button', { name: 'Retry' }).click()
      cy.wait('@getShipment')

      cy.findByRole('heading', { name: /DHL8800000/, level: 1 }).should('be.visible')
    })
  })
})
