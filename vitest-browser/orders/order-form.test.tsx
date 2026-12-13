import { screen, waitFor, within } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vite-plus/test'
import { userEvent as realUser } from 'vite-plus/test/browser/context'

import { mockApi } from '../support/api'
import { currentUrl, renderApp } from '../support/render'
import { signInAs, users } from '../support/session'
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

const fillLine = async (
  user: UserEvent,
  position: number,
  product: string,
  quantity: string,
  price: string,
) => {
  const line = await screen.findByRole('group', { name: `Line ${position}` })
  const fields: [string, string][] = [
    ['Product', product],
    ['Quantity', quantity],
    ['Unit price', price],
  ]
  for (const [label, value] of fields) {
    const input = within(line).getByLabelText(label)
    await user.clear(input)
    await user.type(input, value)
  }
}

const chooseCustomer = async (name: string) => {
  await realUser.click(await screen.findByRole('combobox', { name: 'Customer' }))
  await realUser.click(await screen.findByRole('option', { name }))
}

describe('Order form', () => {
  beforeEach(async () => {
    await signInAs(users.admin)
  })

  describe('Creating an order', () => {
    it('should create a draft with every line and open it', async () => {
      mockCustomers()
      const requests = mockApi({
        method: 'POST',
        url: '/api/orders',
        response: created,
        status: 201,
      })
      mockOrder(created as typeof draftOrder)
      mockNotes(created.id, [])
      const { router, user } = renderApp('/orders/new')

      await chooseCustomer('Grace Hopper')
      await fillLine(user, 1, 'USB-C dock', '2', '189')
      await user.click(screen.getByRole('button', { name: 'Add line' }))
      await fillLine(user, 2, 'Desk lamp', '1', '59.90')
      await waitFor(() => expect(screen.getByText('€437.90')).toBeVisible())

      await user.click(screen.getByRole('button', { name: 'Create order' }))

      await waitFor(() => expect(screen.getByText('ORD-1033 created')).toBeVisible())
      expect(requests).toHaveLength(1)
      const body = requests[0].body as typeof created
      expect(body).toMatchObject({ customerId: 2, customerName: 'Grace Hopper', status: 'draft' })
      expect(body.lines).toEqual(created.lines)
      await waitFor(() =>
        expect(screen.getByRole('heading', { name: /ORD-1033/, level: 1 })).toBeVisible(),
      )
      expect(currentUrl(router)).toBe('/orders/1033')
    })

    it('should not send anything while the form is invalid', async () => {
      mockCustomers()
      const requests = mockApi({
        method: 'POST',
        url: '/api/orders',
        response: created,
        status: 201,
      })
      const { user } = renderApp('/orders/new')

      await fillLine(user, 1, ' ', '0', '-5')
      await user.click(screen.getByRole('button', { name: 'Create order' }))

      await waitFor(() => expect(screen.getByText('Choose a customer')).toBeVisible())
      await waitFor(() => expect(screen.getByText('Enter a product')).toBeVisible())
      await waitFor(() => expect(screen.getByText('At least 1')).toBeVisible())
      await waitFor(() => expect(screen.getByText('Cannot be negative')).toBeVisible())
      expect(requests).toHaveLength(0)
    })

    it('should add and remove lines but always keep one', async () => {
      mockCustomers()
      const { user } = renderApp('/orders/new')

      expect(await screen.findByRole('button', { name: 'Remove line 1' })).toBeDisabled()
      await user.click(screen.getByRole('button', { name: 'Add line' }))
      await user.click(screen.getByRole('button', { name: 'Add line' }))
      expect(screen.getAllByRole('group', { name: /^Line / })).toHaveLength(3)

      await user.click(screen.getByRole('button', { name: 'Remove line 2' }))
      expect(screen.getAllByRole('group', { name: /^Line / })).toHaveLength(2)
      expect(screen.getByRole('button', { name: 'Remove line 1' })).toBeEnabled()
    })

    it('should keep what the user typed when the server rejects the order', async () => {
      mockCustomers()
      const requests = mockApi({
        method: 'POST',
        url: '/api/orders',
        response: { message: 'boom' },
        status: 500,
      })
      const { router, user } = renderApp('/orders/new')

      await chooseCustomer('Ada Lovelace')
      await fillLine(user, 1, 'Whiteboard', '1', '89')
      await user.click(screen.getByRole('button', { name: 'Create order' }))

      await waitFor(() => expect(screen.getByText('Could not create the order')).toBeVisible())
      expect(requests).toHaveLength(1)
      expect(currentUrl(router)).toBe('/orders/new')
      expect(screen.getByLabelText('Product')).toHaveValue('Whiteboard')
    })
  })

  describe('Editing an order', () => {
    it('should load the draft, save the changes and go back to it', async () => {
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
      const requests = mockApi({ method: 'PATCH', url: '/api/orders/1001', response: saved })
      const { router, user } = renderApp('/orders/1001/edit')

      await waitFor(() =>
        expect(screen.getByRole('heading', { name: 'Edit ORD-1001' })).toBeVisible(),
      )
      // The select shows the saved value once its options have loaded.
      await waitFor(() =>
        expect(screen.getByRole('combobox', { name: 'Customer' })).toHaveTextContent(
          'Ada Lovelace',
        ),
      )
      await waitFor(() => expect(screen.getByText('€588.00')).toBeVisible())

      await fillLine(user, 1, 'Standing desk', '3', '489')
      await waitFor(() => expect(screen.getByText('€1,566.00')).toBeVisible())
      // After saving, the detail page loads the order again and gets the saved version.
      mockOrder(saved)
      await user.click(screen.getByRole('button', { name: 'Save changes' }))

      await waitFor(() => expect(screen.getByText('ORD-1001 saved')).toBeVisible())
      expect(requests).toHaveLength(1)
      expect(requests[0].body).toEqual({
        customerId: 1,
        customerName: 'Ada Lovelace',
        lines: saved.lines,
      })
      expect(await screen.findByRole('row', { name: /Total/ })).toHaveTextContent('€1,566.00')
      expect(currentUrl(router)).toBe('/orders/1001')
    })

    it('should refuse to edit an order that is no longer a draft', async () => {
      mockCustomers()
      mockOrder(shippedOrder)
      renderApp('/orders/1002/edit')

      await waitFor(() =>
        expect(
          screen.getByRole('heading', { name: 'ORD-1002 can no longer be edited' }),
        ).toBeVisible(),
      )
      expect(screen.queryByRole('button', { name: 'Save changes' })).toBeNull()
    })
  })
})
