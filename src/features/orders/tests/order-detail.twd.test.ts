import { expect, screenDom, screenDomGlobal, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

import {
  draftOrder,
  mockNotes,
  mockOrder,
  mockOrders,
  notes,
  pendingOrder,
  shippedOrder,
} from './orders.mocks'

const openOrder = async (order = draftOrder, orderNotes = notes) => {
  await mockOrder(order)
  await mockNotes(order.id, orderNotes)
  await twd.visit(`/orders/${order.id}`)
  await twd.waitForRequest('getOrder')
}

describe('Order detail', () => {
  beforeEach(async () => {
    twd.clearRequestMockRules()
    await signInAs(users.admin)
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  describe('Showing an order', () => {
    it('should show the customer, every line and the total', async () => {
      await openOrder()

      const heading = await screenDom.findByRole('heading', { name: /ORD-1001/, level: 1 })
      twd.should(heading, 'contain.text', 'Draft')
      twd.should(await screenDom.findByText('Ada Lovelace · 02 Mar 2026'), 'be.visible')

      const desk = await screenDom.findByRole('row', { name: /Standing desk/ })
      twd.should(desk, 'contain.text', '€489.00')
      const mouse = await screenDom.findByRole('row', { name: /Wireless mouse/ })
      twd.should(mouse, 'contain.text', '2')
      twd.should(mouse, 'contain.text', '€99.00')
      twd.should(await screenDom.findByRole('row', { name: /Total/ }), 'contain.text', '€588.00')
    })

    it('should list the notes of the order', async () => {
      await openOrder()
      await twd.waitForRequest('getNotes')

      const list = await screenDom.findByRole('list', { name: 'Notes' })
      twd.should(list, 'contain.text', 'Customer asked for delivery before Friday.')
      twd.should(list, 'contain.text', 'Sofia · 02 Mar 2026')
    })

    it('should say when an order has no notes', async () => {
      await openOrder(draftOrder, [])
      await twd.waitForRequest('getNotes')

      twd.should(await screenDom.findByText('No notes yet.'), 'be.visible')
    })

    it('should say the order does not exist when the server answers 404', async () => {
      await mockOrder(draftOrder, 404)
      await twd.visit('/orders/1001')
      await twd.waitForRequest('getOrder')

      twd.should(await screenDom.findByRole('heading', { name: 'Order not found' }), 'be.visible')
      twd.should(await screenDom.findByRole('link', { name: 'Back to orders' }), 'be.visible')
    })

    it('should show an error for any other failure', async () => {
      await mockOrder(draftOrder, 500)
      await twd.visit('/orders/1001')
      await twd.waitForRequest('getOrder')

      twd.should(await screenDom.findByRole('alert'), 'contain.text', 'Could not load the order')
    })
  })

  describe('Moving an order forward', () => {
    it('should submit a draft and show it as pending', async () => {
      await openOrder()
      await twd.mockRequest('changeStatus', {
        method: 'PATCH',
        url: '/api/orders/1001',
        response: { ...draftOrder, status: 'pending' },
      })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Submit order' }))
      const rule = await twd.waitForRequest('changeStatus')

      expect(rule.request).to.deep.equal({ status: 'pending' })
      twd.should(await screenDom.findByText('ORD-1001 is now pending'), 'be.visible')
      const heading = await screenDom.findByRole('heading', { name: /ORD-1001/, level: 1 })
      twd.should(heading, 'contain.text', 'Pending')
      twd.should(await screenDom.findByRole('button', { name: 'Mark as paid' }), 'be.visible')
      expect(screenDom.queryByRole('link', { name: 'Edit' })).to.equal(null)
    })

    it('should mark a pending order as paid', async () => {
      await openOrder(pendingOrder, [])
      await twd.mockRequest('changeStatus', {
        method: 'PATCH',
        url: '/api/orders/1003',
        response: { ...pendingOrder, status: 'paid' },
      })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Mark as paid' }))
      const rule = await twd.waitForRequest('changeStatus')

      expect(rule.request).to.deep.equal({ status: 'paid' })
      twd.should(await screenDom.findByRole('button', { name: 'Mark as shipped' }), 'be.visible')
    })

    it('should keep the status and tell the user when the change fails', async () => {
      await openOrder(pendingOrder, [])
      await twd.mockRequest('changeStatus', {
        method: 'PATCH',
        url: '/api/orders/1003',
        response: { message: 'Payment provider down' },
        status: 502,
      })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Mark as paid' }))
      await twd.waitForRequest('changeStatus')

      twd.should(await screenDom.findByText('Could not update ORD-1003'), 'be.visible')
      const heading = await screenDom.findByRole('heading', { name: /ORD-1003/, level: 1 })
      twd.should(heading, 'contain.text', 'Pending')
    })

    it('should offer no actions on a shipped order', async () => {
      await openOrder(shippedOrder, [])

      await screenDom.findByRole('heading', { name: /ORD-1002/, level: 1 })
      expect(screenDom.queryByRole('button', { name: 'Cancel order' })).to.equal(null)
      expect(screenDom.queryByRole('button', { name: 'Delete' })).to.equal(null)
      expect(screenDom.queryByRole('link', { name: 'Edit' })).to.equal(null)
      expect(screenDom.queryByRole('button', { name: /Mark as/ })).to.equal(null)
    })
  })

  describe('Cancelling and deleting', () => {
    it('should cancel an order only after the user confirms', async () => {
      await openOrder(pendingOrder, [])
      await twd.mockRequest('changeStatus', {
        method: 'PATCH',
        url: '/api/orders/1003',
        response: { ...pendingOrder, status: 'cancelled' },
      })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Cancel order' }))
      const dialog = await screenDomGlobal.findByRole('alertdialog', { name: 'Cancel ORD-1003?' })
      twd.should(dialog, 'be.visible')
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Keep it' }))
      await twd.waitFor(() => {
        expect(screenDomGlobal.queryByRole('alertdialog')).to.equal(null)
      })
      expect(twd.getRequestCount('changeStatus')).to.equal(0)

      await userEvent.click(await screenDom.findByRole('button', { name: 'Cancel order' }))
      const confirm = await screenDomGlobal.findByRole('alertdialog', { name: 'Cancel ORD-1003?' })
      twd.should(confirm, 'be.visible')
      // The page behind the dialog is aria-hidden, so the only visible "Cancel order" is the confirm button.
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Cancel order' }))
      const rule = await twd.waitForRequest('changeStatus')

      expect(rule.request).to.deep.equal({ status: 'cancelled' })
      const heading = await screenDom.findByRole('heading', { name: /ORD-1003/, level: 1 })
      twd.should(heading, 'contain.text', 'Cancelled')
    })

    it('should delete a draft and go back to the list', async () => {
      await openOrder()
      await twd.mockRequest('deleteOrder', {
        method: 'DELETE',
        url: '/api/orders/1001',
        response: {},
      })
      await mockOrders([shippedOrder])

      await userEvent.click(await screenDom.findByRole('button', { name: 'Delete' }))
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Delete order' }))
      await twd.waitForRequest('deleteOrder')
      await twd.waitForRequest('getOrders')

      twd.should(await screenDom.findByText('ORD-1001 deleted'), 'be.visible')
      await twd.url().should('eq', `${window.location.origin}/orders`)
      twd.should(await screenDom.findByRole('row', { name: /ORD-1002/ }), 'be.visible')
    })

    it('should stay on the order when the delete fails', async () => {
      await openOrder()
      await twd.mockRequest('deleteOrder', {
        method: 'DELETE',
        url: '/api/orders/1001',
        response: { message: 'Locked' },
        status: 409,
      })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Delete' }))
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Delete order' }))
      await twd.waitForRequest('deleteOrder')

      twd.should(await screenDom.findByText('Could not delete ORD-1001'), 'be.visible')
      await twd.url().should('contain.url', '/orders/1001')
    })
  })

  describe('Notes', () => {
    it('should add a note and show it in the list', async () => {
      await openOrder(draftOrder, [])
      await twd.waitForRequest('getNotes')
      const added = {
        id: 2,
        orderId: 1001,
        author: 'You',
        body: 'Gift wrap requested.',
        createdAt: '2026-03-03T08:00:00.000Z',
      }
      await twd.mockRequest('addNote', {
        method: 'POST',
        url: '/api/orders/1001/notes',
        response: added,
        status: 201,
      })

      const addButton = await screenDom.findByRole('button', { name: 'Add note' })
      twd.should(addButton, 'be.disabled')
      await userEvent.type(
        await screenDom.findByLabelText('Add a note'),
        '  Gift wrap requested.  ',
      )
      await mockNotes(1001, [added])
      await userEvent.click(addButton)
      const rule = await twd.waitForRequest('addNote')

      expect(rule.request).to.deep.include({ body: 'Gift wrap requested.', author: 'You' })
      const list = await screenDom.findByRole('list', { name: 'Notes' })
      twd.should(list, 'contain.text', 'Gift wrap requested.')
      twd.should(await screenDom.findByLabelText('Add a note'), 'have.value', '')
    })

    it('should keep the text when the note cannot be saved', async () => {
      await openOrder(draftOrder, [])
      await twd.waitForRequest('getNotes')
      await twd.mockRequest('addNote', {
        method: 'POST',
        url: '/api/orders/1001/notes',
        response: { message: 'boom' },
        status: 500,
      })

      await userEvent.type(await screenDom.findByLabelText('Add a note'), 'Call back tomorrow')
      await userEvent.click(await screenDom.findByRole('button', { name: 'Add note' }))
      await twd.waitForRequest('addNote')

      twd.should(await screenDom.findByText('Could not add the note. Try again.'), 'be.visible')
      twd.should(await screenDom.findByLabelText('Add a note'), 'have.value', 'Call back tomorrow')
    })
  })
})
