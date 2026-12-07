import { mockApi } from '../../support/api'
import { signInAs, users } from '../../support/session'
import {
  draftOrder,
  mockNotes,
  mockOrder,
  mockOrders,
  notes,
  pendingOrder,
  shippedOrder,
} from './orders.mocks'

const openOrder = (order = draftOrder, orderNotes = notes) => {
  mockOrder(order)
  mockNotes(order.id, orderNotes)
  cy.visit(`/orders/${order.id}`)
  cy.wait('@getOrder')
}

const orderHeading = (name: RegExp) => cy.findByRole('heading', { name, level: 1 })

describe('Order detail', () => {
  beforeEach(() => {
    signInAs(users.admin)
  })

  describe('Showing an order', () => {
    it('should show the customer, every line and the total', () => {
      openOrder()

      orderHeading(/ORD-1001/).should('contain.text', 'Draft')
      cy.findByText('Ada Lovelace · 02 Mar 2026').should('be.visible')

      cy.findByRole('row', { name: /Standing desk/ }).should('contain.text', '€489.00')
      cy.findByRole('row', { name: /Wireless mouse/ })
        .should('contain.text', '2')
        .and('contain.text', '€99.00')
      cy.findByRole('row', { name: /Total/ }).should('contain.text', '€588.00')
    })

    it('should list the notes of the order', () => {
      openOrder()
      cy.wait('@getNotes')

      cy.findByRole('list', { name: 'Notes' })
        .should('contain.text', 'Customer asked for delivery before Friday.')
        .and('contain.text', 'Sofia · 02 Mar 2026')
    })

    it('should say when an order has no notes', () => {
      openOrder(draftOrder, [])
      cy.wait('@getNotes')

      cy.findByText('No notes yet.').should('be.visible')
    })

    it('should say the order does not exist when the server answers 404', () => {
      mockOrder(draftOrder, 404)
      cy.visit('/orders/1001')
      cy.wait('@getOrder')

      cy.findByRole('heading', { name: 'Order not found' }).should('be.visible')
      cy.findByRole('link', { name: 'Back to orders' }).should('be.visible')
    })

    it('should show an error for any other failure', () => {
      mockOrder(draftOrder, 500)
      cy.visit('/orders/1001')
      cy.wait('@getOrder')

      cy.findByRole('alert').should('contain.text', 'Could not load the order')
    })
  })

  describe('Moving an order forward', () => {
    it('should submit a draft and show it as pending', () => {
      openOrder()
      mockApi('changeStatus', {
        method: 'PATCH',
        url: '/api/orders/1001',
        response: { ...draftOrder, status: 'pending' },
      })

      cy.findByRole('button', { name: 'Submit order' }).click()
      cy.wait('@changeStatus').its('request.body').should('deep.equal', { status: 'pending' })

      cy.findByText('ORD-1001 is now pending').should('be.visible')
      orderHeading(/ORD-1001/).should('contain.text', 'Pending')
      cy.findByRole('button', { name: 'Mark as paid' }).should('be.visible')
      cy.findByRole('link', { name: 'Edit' }).should('not.exist')
    })

    it('should mark a pending order as paid', () => {
      openOrder(pendingOrder, [])
      mockApi('changeStatus', {
        method: 'PATCH',
        url: '/api/orders/1003',
        response: { ...pendingOrder, status: 'paid' },
      })

      cy.findByRole('button', { name: 'Mark as paid' }).click()
      cy.wait('@changeStatus').its('request.body').should('deep.equal', { status: 'paid' })

      cy.findByRole('button', { name: 'Mark as shipped' }).should('be.visible')
    })

    it('should keep the status and tell the user when the change fails', () => {
      openOrder(pendingOrder, [])
      mockApi('changeStatus', {
        method: 'PATCH',
        url: '/api/orders/1003',
        response: { message: 'Payment provider down' },
        status: 502,
      })

      cy.findByRole('button', { name: 'Mark as paid' }).click()
      cy.wait('@changeStatus')

      cy.findByText('Could not update ORD-1003').should('be.visible')
      orderHeading(/ORD-1003/).should('contain.text', 'Pending')
    })

    it('should offer no actions on a shipped order', () => {
      openOrder(shippedOrder, [])

      orderHeading(/ORD-1002/).should('be.visible')
      cy.findByRole('button', { name: 'Cancel order' }).should('not.exist')
      cy.findByRole('button', { name: 'Delete' }).should('not.exist')
      cy.findByRole('link', { name: 'Edit' }).should('not.exist')
      cy.findByRole('button', { name: /Mark as/ }).should('not.exist')
    })
  })

  describe('Cancelling and deleting', () => {
    it('should cancel an order only after the user confirms', () => {
      openOrder(pendingOrder, [])
      mockApi('changeStatus', {
        method: 'PATCH',
        url: '/api/orders/1003',
        response: { ...pendingOrder, status: 'cancelled' },
      })

      cy.findByRole('button', { name: 'Cancel order' }).click()
      cy.findByRole('alertdialog', { name: 'Cancel ORD-1003?' }).should('be.visible')
      cy.findByRole('button', { name: 'Keep it' }).click()
      cy.findByRole('alertdialog').should('not.exist')
      cy.get('@changeStatus.all').should('have.length', 0)

      cy.findByRole('button', { name: 'Cancel order' }).click()
      cy.findByRole('alertdialog', { name: 'Cancel ORD-1003?' }).should('be.visible')
      // The page behind the dialog is aria-hidden, so the only visible "Cancel order" is the confirm button.
      cy.findByRole('button', { name: 'Cancel order' }).click()
      cy.wait('@changeStatus').its('request.body').should('deep.equal', { status: 'cancelled' })

      orderHeading(/ORD-1003/).should('contain.text', 'Cancelled')
    })

    it('should delete a draft and go back to the list', () => {
      openOrder()
      mockApi('deleteOrder', { method: 'DELETE', url: '/api/orders/1001', response: {} })
      mockOrders([shippedOrder])

      cy.findByRole('button', { name: 'Delete' }).click()
      cy.findByRole('button', { name: 'Delete order' }).click()
      cy.wait('@deleteOrder')
      cy.wait('@getOrders')

      cy.findByText('ORD-1001 deleted').should('be.visible')
      cy.location('pathname').should('eq', '/orders')
      cy.findByRole('row', { name: /ORD-1002/ }).should('be.visible')
    })

    it('should stay on the order when the delete fails', () => {
      openOrder()
      mockApi('deleteOrder', {
        method: 'DELETE',
        url: '/api/orders/1001',
        response: { message: 'Locked' },
        status: 409,
      })

      cy.findByRole('button', { name: 'Delete' }).click()
      cy.findByRole('button', { name: 'Delete order' }).click()
      cy.wait('@deleteOrder')

      cy.findByText('Could not delete ORD-1001').should('be.visible')
      cy.location('pathname').should('eq', '/orders/1001')
    })
  })

  describe('Notes', () => {
    it('should add a note and show it in the list', () => {
      openOrder(draftOrder, [])
      cy.wait('@getNotes')
      const added = {
        id: 2,
        orderId: 1001,
        author: 'You',
        body: 'Gift wrap requested.',
        createdAt: '2026-03-03T08:00:00.000Z',
      }
      mockApi('addNote', {
        method: 'POST',
        url: '/api/orders/1001/notes',
        response: added,
        status: 201,
      })

      cy.findByRole('button', { name: 'Add note' }).should('be.disabled')
      cy.findByLabelText('Add a note').type('  Gift wrap requested.  ')
      mockNotes(1001, [added])
      cy.findByRole('button', { name: 'Add note' }).click()
      cy.wait('@addNote')
        .its('request.body')
        .should('deep.include', { body: 'Gift wrap requested.', author: 'You' })

      cy.findByRole('list', { name: 'Notes' }).should('contain.text', 'Gift wrap requested.')
      cy.findByLabelText('Add a note').should('have.value', '')
    })

    it('should keep the text when the note cannot be saved', () => {
      openOrder(draftOrder, [])
      cy.wait('@getNotes')
      mockApi('addNote', {
        method: 'POST',
        url: '/api/orders/1001/notes',
        response: { message: 'boom' },
        status: 500,
      })

      cy.findByLabelText('Add a note').type('Call back tomorrow')
      cy.findByRole('button', { name: 'Add note' }).click()
      cy.wait('@addNote')

      cy.findByText('Could not add the note. Try again.').should('be.visible')
      cy.findByLabelText('Add a note').should('have.value', 'Call back tomorrow')
    })
  })
})
