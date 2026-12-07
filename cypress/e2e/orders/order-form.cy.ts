import { mockApi } from '../../support/api'
import { signInAs, users } from '../../support/session'
import { draftOrder, mockCustomers, mockNotes, mockOrder, shippedOrder } from './orders.mocks'

const created = {
  id: 1033,
  customerId: 2,
  customerName: 'Grace Hopper',
  status: 'draft',
  createdAt: '2026-12-06T10:00:00.000Z',
  lines: [
    { product: 'USB-C dock', quantity: 2, unitPrice: 189 },
    { product: 'Desk lamp', quantity: 1, unitPrice: 59.9 },
  ],
}

const fillLine = (position: number, product: string, quantity: string, price: string) => {
  const input = (index: number) =>
    cy
      .findByRole('group', { name: `Line ${position}` })
      .find('input')
      .eq(index)
  input(0).clear().type(product)
  input(1).clear().type(quantity)
  input(2).clear().type(price)
}

const chooseCustomer = (name: string) => {
  cy.findByRole('combobox', { name: 'Customer' }).click()
  // Radix ignores a pointerup within 10px of the pointerdown that opened the list, and the first
  // option opens right over the trigger: click its right edge so the click lands farther away.
  cy.findByRole('option', { name }).click('right')
}

describe('Order form', () => {
  beforeEach(() => {
    signInAs(users.admin)
  })

  describe('Creating an order', () => {
    it('should create a draft with every line and open it', () => {
      mockCustomers()
      mockApi('createOrder', { method: 'POST', url: '/api/orders', response: created, status: 201 })
      mockOrder(created as typeof draftOrder)
      mockNotes(created.id, [])
      cy.visit('/orders/new')
      cy.wait('@getCustomers')

      chooseCustomer('Grace Hopper')
      fillLine(1, 'USB-C dock', '2', '189')
      cy.findByRole('button', { name: 'Add line' }).click()
      fillLine(2, 'Desk lamp', '1', '59.90')
      cy.findByText('€437.90').should('be.visible')

      cy.findByRole('button', { name: 'Create order' }).click()
      cy.wait('@createOrder')
        .its('request.body')
        .should((body) => {
          expect(body).to.deep.include({
            customerId: 2,
            customerName: 'Grace Hopper',
            status: 'draft',
          })
          expect(body.lines).to.deep.equal(created.lines)
        })

      cy.findByText('ORD-1033 created').should('be.visible')
      cy.location('pathname').should('eq', '/orders/1033')
      cy.wait(['@getOrder', '@getNotes'])
      cy.findByRole('heading', { name: /ORD-1033/, level: 1 }).should('be.visible')
    })

    it('should not send anything while the form is invalid', () => {
      mockCustomers()
      mockApi('createOrder', { method: 'POST', url: '/api/orders', response: created, status: 201 })
      cy.visit('/orders/new')
      cy.wait('@getCustomers')

      fillLine(1, ' ', '0', '-5')
      cy.findByRole('button', { name: 'Create order' }).click()

      cy.findByText('Choose a customer').should('be.visible')
      cy.findByText('Enter a product').should('be.visible')
      cy.findByText('At least 1').should('be.visible')
      cy.findByText('Cannot be negative').should('be.visible')
      cy.get('@createOrder.all').should('have.length', 0)
    })

    it('should add and remove lines but always keep one', () => {
      mockCustomers()
      cy.visit('/orders/new')
      cy.wait('@getCustomers')

      cy.findByRole('button', { name: 'Remove line 1' }).should('be.disabled')
      cy.findByRole('button', { name: 'Add line' }).click()
      cy.findByRole('button', { name: 'Add line' }).click()
      cy.findAllByRole('group', { name: /^Line / }).should('have.length', 3)

      cy.findByRole('button', { name: 'Remove line 2' }).click()
      cy.findAllByRole('group', { name: /^Line / }).should('have.length', 2)
      cy.findByRole('button', { name: 'Remove line 1' }).should('be.enabled')
    })

    it('should keep what the user typed when the server rejects the order', () => {
      mockCustomers()
      mockApi('createOrder', {
        method: 'POST',
        url: '/api/orders',
        response: { message: 'boom' },
        status: 500,
      })
      cy.visit('/orders/new')
      cy.wait('@getCustomers')

      chooseCustomer('Ada Lovelace')
      fillLine(1, 'Whiteboard', '1', '89')
      cy.findByRole('button', { name: 'Create order' }).click()
      cy.wait('@createOrder')

      cy.findByText('Could not create the order').should('be.visible')
      cy.location('pathname').should('eq', '/orders/new')
      cy.findByLabelText('Product').should('have.value', 'Whiteboard')
    })
  })

  describe('Editing an order', () => {
    it('should load the draft, save the changes and go back to it', () => {
      mockCustomers()
      mockOrder(draftOrder)
      mockNotes(draftOrder.id, [])
      const saved = {
        ...draftOrder,
        lines: [
          { product: 'Standing desk', quantity: 3, unitPrice: 489 },
          { product: 'Wireless mouse', quantity: 2, unitPrice: 49.5 },
        ],
      }
      mockApi('updateOrder', { method: 'PATCH', url: '/api/orders/1001', response: saved })
      cy.visit('/orders/1001/edit')
      cy.wait(['@getOrder', '@getCustomers'])

      cy.findByRole('heading', { name: 'Edit ORD-1001' }).should('be.visible')
      cy.findByRole('combobox', { name: 'Customer' }).should('contain.text', 'Ada Lovelace')
      cy.findByText('€588.00').should('be.visible')

      fillLine(1, 'Standing desk', '3', '489')
      cy.findByText('€1,566.00').should('be.visible')
      // After saving, the detail page loads the order again and gets the saved version.
      mockOrder(saved)
      cy.findByRole('button', { name: 'Save changes' }).click()
      cy.wait('@updateOrder').its('request.body').should('deep.equal', {
        customerId: 1,
        customerName: 'Ada Lovelace',
        lines: saved.lines,
      })

      cy.findByText('ORD-1001 saved').should('be.visible')
      cy.location('pathname').should('eq', '/orders/1001')
      cy.wait('@getNotes')
      cy.findByRole('row', { name: /Total/ }).should('contain.text', '€1,566.00')
    })

    it('should refuse to edit an order that is no longer a draft', () => {
      mockCustomers()
      mockOrder(shippedOrder)
      cy.visit('/orders/1002/edit')
      cy.wait('@getOrder')

      cy.findByRole('heading', { name: 'ORD-1002 can no longer be edited' }).should('be.visible')
      cy.findByRole('button', { name: 'Save changes' }).should('not.exist')
    })
  })
})
