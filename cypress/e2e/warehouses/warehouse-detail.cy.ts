import type { StockItem } from '../../../src/features/warehouses/types'
import { mockApi } from '../../support/api'
import { signInAs, users } from '../../support/session'
import {
  barcelona,
  barcelonaStock,
  lisbon,
  madrid,
  madridStock,
  mockStock,
  mockWarehouse,
  mockWarehouses,
  transferOf,
} from './warehouses.mocks'

const openMadrid = () => {
  mockWarehouse(madrid)
  mockStock(madridStock)
  cy.visit('/warehouses/1')
  cy.wait(['@getWarehouse', '@getStock'])
}

const openTransfer = () => {
  mockWarehouses([barcelona, lisbon, madrid])
  cy.findByRole('button', { name: 'Transfer stock' }).click()
  cy.wait('@getWarehouses')
  return cy.findByRole('dialog', { name: 'Transfer stock' })
}

/**
 * Cypress's click on an option of these Radix Selects does not select it: the select opens a few
 * ms after Cypress's synthetic click on the trigger ends, so it treats the option's pointerup as
 * the end of the opening click (the pointer did not move) and ignores it. The option is picked
 * with the keyboard instead, as a user can: focused first, or `type` would click it.
 */
const pick = (option: string) => cy.findByRole('option', { name: option }).focus().type('{enter}')

const choose = (field: string, option: string) => {
  cy.findByRole('combobox', { name: field }).click()
  pick(option)
}

const fillQuantity = (quantity: string) => cy.findByLabelText('Quantity').clear().type(quantity)

/** The transfer, and taking the units out of `source`, the stock row it leaves from. */
const mockTransferWrites = (source: StockItem, toWarehouseId: number, quantity: number) => {
  mockApi('createTransfer', {
    method: 'POST',
    url: '/api/transfers',
    response: transferOf(source, toWarehouseId, quantity),
    status: 201,
  })
  mockApi('decreaseSource', {
    method: 'PATCH',
    url: `/api/stock/${source.id}`,
    response: { ...source, quantity: source.quantity - quantity },
  })
}

describe('Warehouses', () => {
  beforeEach(() => {
    signInAs(users.admin)
  })

  describe('Detail', () => {
    it('should list the stock of the warehouse and filter it by product', () => {
      openMadrid()

      cy.findByRole('heading', { name: 'Madrid Central', level: 1 }).should('be.visible')
      cy.findByText('MAD-1 · Madrid, Spain').should('be.visible')
      cy.findByRole('row', { name: /Wireless mouse/ })
        .should('contain.text', 'SKU-105')
        .and('contain.text', '1,200')
      cy.findByRole('row', { name: /Standing desk/ }).should('be.visible')

      cy.findByLabelText('Filter products').type('MOUSE')
      cy.findByRole('row', { name: /Standing desk/ }).should('not.exist')
      cy.findByRole('row', { name: /Wireless mouse/ }).should('be.visible')

      cy.findByLabelText('Filter products').type('pad')
      cy.findByText('No products match the filter').should('be.visible')
      cy.get('@getStock.all').should('have.length', 1)
    })

    it('should say when the warehouse holds no stock', () => {
      mockWarehouse(lisbon)
      mockApi('getStock', {
        method: 'GET',
        url: '/api/stock?warehouseId=3&_sort=productName&_order=asc',
        response: [],
      })
      cy.visit('/warehouses/3')
      cy.wait(['@getWarehouse', '@getStock'])

      cy.findByText('No stock in this warehouse').should('be.visible')
      cy.findByRole('button', { name: 'Transfer stock' }).should('be.disabled')
    })

    it('should say the warehouse does not exist when the server answers 404', () => {
      mockWarehouse(madrid, 404)
      mockStock([])
      cy.visit('/warehouses/1')
      cy.wait('@getWarehouse')

      cy.findByRole('heading', { name: 'Warehouse not found' }).should('be.visible')
      cy.findByRole('link', { name: 'Back to warehouses' }).should('be.visible')
    })
  })

  describe('Transferring stock', () => {
    it('should move units into the stock the destination already has', () => {
      openMadrid()
      openTransfer().should('contain.text', 'Move units from Madrid Central to another warehouse.')

      mockTransferWrites(madridStock[1]!, 2, 5)
      mockApi('findDestinationStock', {
        method: 'GET',
        url: '/api/stock?warehouseId=2&productId=5',
        response: barcelonaStock,
      })
      mockApi('increaseDestination', {
        method: 'PATCH',
        url: '/api/stock/20',
        response: { ...barcelonaStock[0], quantity: 305 },
      })
      mockStock([madridStock[0]!, { ...madridStock[1]!, quantity: 1195 }])

      choose('Product', 'Wireless mouse')
      cy.findByText('1,200 available').should('be.visible')
      // The source is not a destination.
      cy.findByRole('combobox', { name: 'Destination' }).click()
      cy.findByRole('option', { name: 'Barcelona Port' }).should('be.visible')
      cy.findByRole('option', { name: 'Madrid Central' }).should('not.exist')
      pick('Barcelona Port')
      fillQuantity('5')
      cy.findByRole('button', { name: 'Transfer' }).click()

      cy.wait('@createTransfer')
        .its('request.body')
        .then((transfer) => {
          expect(transfer).to.deep.include({
            productId: 5,
            productName: 'Wireless mouse',
            fromWarehouseId: 1,
            toWarehouseId: 2,
            quantity: 5,
          })
          expect(transfer.createdAt).to.be.a('string')
        })
      cy.wait('@decreaseSource').its('request.body').should('deep.equal', { quantity: 1195 })
      cy.wait('@findDestinationStock')
      cy.wait('@increaseDestination').its('request.body').should('deep.equal', { quantity: 305 })
      cy.wait('@getStock')

      cy.findByText('Moved 5 × Wireless mouse').should('be.visible')
      cy.findByRole('dialog').should('not.exist')
      cy.findByRole('row', { name: /Wireless mouse/ }).should('contain.text', '1,195')
    })

    it('should create the stock row when the destination does not have the product', () => {
      openMadrid()
      openTransfer()

      mockTransferWrites(madridStock[0]!, 3, 10)
      mockApi('findDestinationStock', {
        method: 'GET',
        url: '/api/stock?warehouseId=3&productId=1',
        response: [],
      })
      mockApi('createDestination', {
        method: 'POST',
        url: '/api/stock',
        response: {
          id: 40,
          warehouseId: 3,
          productId: 1,
          productName: 'Standing desk',
          sku: 'SKU-101',
          quantity: 10,
        },
        status: 201,
      })
      mockStock([{ ...madridStock[0]!, quantity: 24 }, madridStock[1]!])

      choose('Product', 'Standing desk')
      choose('Destination', 'Lisbon Hub')
      fillQuantity('10')
      cy.findByRole('button', { name: 'Transfer' }).click()

      cy.wait('@createTransfer')
      cy.wait('@decreaseSource').its('request.body').should('deep.equal', { quantity: 24 })
      cy.wait('@findDestinationStock')
      cy.wait('@createDestination').its('request.body').should('deep.equal', {
        warehouseId: 3,
        productId: 1,
        productName: 'Standing desk',
        sku: 'SKU-101',
        quantity: 10,
      })
      cy.wait('@getStock')
      cy.findByRole('row', { name: /Standing desk/ }).should('contain.text', '24')
    })

    it('should not send anything while the transfer is invalid', () => {
      openMadrid()
      openTransfer()
      mockTransferWrites(madridStock[0]!, 2, 35)

      fillQuantity('0')
      cy.findByRole('button', { name: 'Transfer' }).click()
      cy.findByText('Choose a product').should('be.visible')
      cy.findByText('Choose a destination').should('be.visible')
      cy.findByText('At least 1').should('be.visible')

      choose('Product', 'Standing desk')
      choose('Destination', 'Barcelona Port')
      fillQuantity('35')
      cy.findByRole('button', { name: 'Transfer' }).click()
      cy.findByText('Only 34 available').should('be.visible')
      cy.get('@createTransfer.all').should('have.length', 0)
      cy.get('@decreaseSource.all').should('have.length', 0)
    })

    it('should keep the dialog open and tell the user when the transfer fails', () => {
      openMadrid()
      openTransfer()
      mockApi('createTransfer', {
        method: 'POST',
        url: '/api/transfers',
        response: { message: 'boom' },
        status: 500,
      })

      choose('Product', 'Standing desk')
      choose('Destination', 'Barcelona Port')
      fillQuantity('2')
      cy.findByRole('button', { name: 'Transfer' }).click()
      cy.wait('@createTransfer')

      cy.findByText('Could not transfer the stock').should('be.visible')
      cy.findByRole('dialog', { name: 'Transfer stock' }).should('be.visible')
      cy.get('@getStock.all').should('have.length', 1)
    })
  })
})
