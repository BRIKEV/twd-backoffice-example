import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import { mockApi } from '../support/api'
import { currentUrl, renderApp } from '../support/render'
import { signInAs, users } from '../support/session'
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
  return renderApp(`/orders/${order.id}`)
}

const findOrderHeading = (name: RegExp) => screen.findByRole('heading', { name, level: 1 })

describe('Order detail', () => {
  beforeEach(async () => {
    await signInAs(users.admin)
  })

  describe('Showing an order', () => {
    it('should show the customer, every line and the total', async () => {
      openOrder()

      expect(await findOrderHeading(/ORD-1001/)).toHaveTextContent('Draft')
      await waitFor(() => expect(screen.getByText('Ada Lovelace · 02 Mar 2026')).toBeVisible())

      const desk = await screen.findByRole('row', { name: /Standing desk/ })
      expect(desk).toHaveTextContent('€489.00')
      const mouse = screen.getByRole('row', { name: /Wireless mouse/ })
      expect(mouse).toHaveTextContent('2')
      expect(mouse).toHaveTextContent('€99.00')
      expect(screen.getByRole('row', { name: /Total/ })).toHaveTextContent('€588.00')
    })

    it('should list the notes of the order', async () => {
      openOrder()

      const list = await screen.findByRole('list', { name: 'Notes' })
      expect(list).toHaveTextContent('Customer asked for delivery before Friday.')
      expect(list).toHaveTextContent('Sofia · 02 Mar 2026')
    })

    it('should say when an order has no notes', async () => {
      openOrder(draftOrder, [])

      await waitFor(() => expect(screen.getByText('No notes yet.')).toBeVisible())
    })

    it('should say the order does not exist when the server answers 404', async () => {
      mockOrder(draftOrder, 404)
      renderApp('/orders/1001')

      await waitFor(() =>
        expect(screen.getByRole('heading', { name: 'Order not found' })).toBeVisible(),
      )
      expect(screen.getByRole('link', { name: 'Back to orders' })).toBeVisible()
    })

    it('should show an error for any other failure', async () => {
      mockOrder(draftOrder, 500)
      renderApp('/orders/1001')

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the order')
    })
  })

  describe('Moving an order forward', () => {
    it('should submit a draft and show it as pending', async () => {
      const { user } = openOrder()
      const requests = mockApi({
        method: 'PATCH',
        url: '/api/orders/1001',
        response: { ...draftOrder, status: 'pending' },
      })

      await user.click(await screen.findByRole('button', { name: 'Submit order' }))

      await waitFor(() => expect(screen.getByText('ORD-1001 is now pending')).toBeVisible())
      expect(requests).toHaveLength(1)
      expect(requests[0].body).toEqual({ status: 'pending' })
      expect(await findOrderHeading(/ORD-1001/)).toHaveTextContent('Pending')
      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Mark as paid' })).toBeVisible(),
      )
      expect(screen.queryByRole('link', { name: 'Edit' })).toBeNull()
    })

    it('should mark a pending order as paid', async () => {
      const { user } = openOrder(pendingOrder, [])
      const requests = mockApi({
        method: 'PATCH',
        url: '/api/orders/1003',
        response: { ...pendingOrder, status: 'paid' },
      })

      await user.click(await screen.findByRole('button', { name: 'Mark as paid' }))

      await waitFor(() =>
        expect(screen.getByRole('button', { name: 'Mark as shipped' })).toBeVisible(),
      )
      expect(requests).toHaveLength(1)
      expect(requests[0].body).toEqual({ status: 'paid' })
    })

    it('should keep the status and tell the user when the change fails', async () => {
      const { user } = openOrder(pendingOrder, [])
      mockApi({
        method: 'PATCH',
        url: '/api/orders/1003',
        response: { message: 'Payment provider down' },
        status: 502,
      })

      await user.click(await screen.findByRole('button', { name: 'Mark as paid' }))

      await waitFor(() => expect(screen.getByText('Could not update ORD-1003')).toBeVisible())
      expect(await findOrderHeading(/ORD-1003/)).toHaveTextContent('Pending')
    })

    it('should offer no actions on a shipped order', async () => {
      openOrder(shippedOrder, [])

      await findOrderHeading(/ORD-1002/)
      expect(screen.queryByRole('button', { name: 'Cancel order' })).toBeNull()
      expect(screen.queryByRole('button', { name: 'Delete' })).toBeNull()
      expect(screen.queryByRole('link', { name: 'Edit' })).toBeNull()
      expect(screen.queryByRole('button', { name: /Mark as/ })).toBeNull()
    })
  })

  describe('Cancelling and deleting', () => {
    it('should cancel an order only after the user confirms', async () => {
      const { user } = openOrder(pendingOrder, [])
      const requests = mockApi({
        method: 'PATCH',
        url: '/api/orders/1003',
        response: { ...pendingOrder, status: 'cancelled' },
      })

      await user.click(await screen.findByRole('button', { name: 'Cancel order' }))
      await waitFor(() =>
        expect(screen.getByRole('alertdialog', { name: 'Cancel ORD-1003?' })).toBeVisible(),
      )
      await user.click(screen.getByRole('button', { name: 'Keep it' }))
      await waitFor(() => expect(screen.queryByRole('alertdialog')).toBeNull())
      expect(requests).toHaveLength(0)

      await user.click(await screen.findByRole('button', { name: 'Cancel order' }))
      const confirm = await screen.findByRole('alertdialog', { name: 'Cancel ORD-1003?' })
      await waitFor(() => expect(confirm).toBeVisible())
      await user.click(within(confirm).getByRole('button', { name: 'Cancel order' }))

      await waitFor(() => expect(requests).toHaveLength(1))
      expect(requests[0].body).toEqual({ status: 'cancelled' })
      await waitFor(() =>
        expect(screen.getByRole('heading', { name: /ORD-1003/, level: 1 })).toHaveTextContent(
          'Cancelled',
        ),
      )
    })

    it('should delete a draft and go back to the list', async () => {
      const { router, user } = openOrder()
      const requests = mockApi({ method: 'DELETE', url: '/api/orders/1001', response: {} })
      mockOrders([shippedOrder])

      await user.click(await screen.findByRole('button', { name: 'Delete' }))
      await user.click(await screen.findByRole('button', { name: 'Delete order' }))

      await waitFor(() => expect(screen.getByText('ORD-1001 deleted')).toBeVisible())
      expect(requests).toHaveLength(1)
      await waitFor(() => expect(screen.getByRole('row', { name: /ORD-1002/ })).toBeVisible())
      expect(currentUrl(router)).toBe('/orders')
    })

    it('should stay on the order when the delete fails', async () => {
      const { router, user } = openOrder()
      const requests = mockApi({
        method: 'DELETE',
        url: '/api/orders/1001',
        response: { message: 'Locked' },
        status: 409,
      })

      await user.click(await screen.findByRole('button', { name: 'Delete' }))
      await user.click(await screen.findByRole('button', { name: 'Delete order' }))

      await waitFor(() => expect(screen.getByText('Could not delete ORD-1001')).toBeVisible())
      expect(requests).toHaveLength(1)
      expect(currentUrl(router)).toBe('/orders/1001')
    })
  })

  describe('Notes', () => {
    it('should add a note and show it in the list', async () => {
      const { user } = openOrder(draftOrder, [])
      await waitFor(() => expect(screen.getByText('No notes yet.')).toBeVisible())
      const added = {
        id: 2,
        orderId: 1001,
        author: 'You',
        body: 'Gift wrap requested.',
        createdAt: '2026-03-03T08:00:00.000Z',
      }
      const requests = mockApi({
        method: 'POST',
        url: '/api/orders/1001/notes',
        response: added,
        status: 201,
      })

      const addButton = screen.getByRole('button', { name: 'Add note' })
      expect(addButton).toBeDisabled()
      await user.type(screen.getByLabelText('Add a note'), '  Gift wrap requested.  ')
      mockNotes(1001, [added])
      await user.click(addButton)

      const list = await screen.findByRole('list', { name: 'Notes' })
      expect(list).toHaveTextContent('Gift wrap requested.')
      expect(requests).toHaveLength(1)
      expect(requests[0].body).toMatchObject({ body: 'Gift wrap requested.', author: 'You' })
      expect(screen.getByLabelText('Add a note')).toHaveValue('')
    })

    it('should keep the text when the note cannot be saved', async () => {
      const { user } = openOrder(draftOrder, [])
      await waitFor(() => expect(screen.getByText('No notes yet.')).toBeVisible())
      mockApi({
        method: 'POST',
        url: '/api/orders/1001/notes',
        response: { message: 'boom' },
        status: 500,
      })

      await user.type(screen.getByLabelText('Add a note'), 'Call back tomorrow')
      await user.click(screen.getByRole('button', { name: 'Add note' }))

      await waitFor(() =>
        expect(screen.getByText('Could not add the note. Try again.')).toBeVisible(),
      )
      expect(screen.getByLabelText('Add a note')).toHaveValue('Call back tomorrow')
    })
  })
})
