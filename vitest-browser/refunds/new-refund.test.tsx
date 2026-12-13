import { screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vite-plus/test'
import { userEvent as realUser } from 'vite-plus/test/browser/context'

import type { Refund } from '@/features/refunds/types'

import { mockApi } from '../support/api'
import { currentUrl, renderApp } from '../support/render'
import { signInAs, users } from '../support/session'
import { mockRefund, mockRefundableOrders } from './refunds.mocks'

const created: Refund = {
  id: 31,
  orderId: 1010,
  customerName: 'Ada Lovelace',
  amount: 25,
  reason: 'Cables missing from the box',
  status: 'requested',
  requestedAt: '2026-12-06T10:00:00.000Z',
}

const openForm = () => {
  mockRefundableOrders()
  return renderApp('/refunds/new')
}

const chooseOrder = async (name: RegExp) => {
  await realUser.click(await screen.findByRole('combobox', { name: 'Order' }))
  await realUser.click(await screen.findByRole('option', { name }))
}

const mockCreate = (status = 201) =>
  mockApi({
    method: 'POST',
    url: '/api/refunds',
    response: status === 201 ? created : { message: 'boom' },
    status,
  })

describe('Refunds', () => {
  beforeEach(async () => {
    await signInAs(users.admin)
  })

  describe('Requesting a refund', () => {
    it('should request a refund for a paid order and open it', async () => {
      const { router, user } = openForm()
      const requests = mockCreate()
      mockRefund(created)

      await chooseOrder(/ORD-1010 · Ada Lovelace/)
      await waitFor(() => expect(screen.getByText('Order total €274.00')).toBeVisible())
      await user.type(screen.getByLabelText('Amount'), '25')
      await user.type(screen.getByLabelText('Reason'), '  Cables missing from the box  ')
      await user.click(screen.getByRole('button', { name: 'Request refund' }))

      // Sonner fades a toast in: wait until it is shown.
      await waitFor(() => expect(screen.getByText('REF-31 requested')).toBeVisible())
      expect(requests).toHaveLength(1)
      expect(requests[0].body).toMatchObject({
        orderId: 1010,
        customerName: 'Ada Lovelace',
        amount: 25,
        reason: 'Cables missing from the box',
        status: 'requested',
      })
      expect((requests[0].body as Refund).requestedAt).toEqual(expect.any(String))
      const heading = await screen.findByRole('heading', { name: /REF-31/, level: 1 })
      expect(heading).toHaveTextContent('Requested')
      expect(currentUrl(router)).toBe('/refunds/31')
    })

    it('should not send anything while the form is invalid', async () => {
      const { user } = openForm()
      const requests = mockCreate()

      await user.click(await screen.findByRole('button', { name: 'Request refund' }))
      await waitFor(() => expect(screen.getByText('Choose an order')).toBeVisible())
      expect(screen.getByText('Enter an amount')).toBeVisible()
      expect(screen.getByText('Enter a reason')).toBeVisible()

      await chooseOrder(/ORD-1011 · Grace Hopper/)
      await user.type(screen.getByLabelText('Amount'), '60')
      await user.type(screen.getByLabelText('Reason'), 'Too dim')
      await user.click(screen.getByRole('button', { name: 'Request refund' }))
      await waitFor(() =>
        expect(screen.getByText('Cannot be more than the order total')).toBeVisible(),
      )

      await user.clear(screen.getByLabelText('Amount'))
      await user.type(screen.getByLabelText('Amount'), '-1')
      await user.click(screen.getByRole('button', { name: 'Request refund' }))
      await waitFor(() => expect(screen.getByText('Must be more than zero')).toBeVisible())
      expect(requests).toHaveLength(0)
    })

    it('should keep what the user typed when the server rejects the refund', async () => {
      const { router, user } = openForm()
      const requests = mockCreate(500)

      await chooseOrder(/ORD-1010/)
      await user.type(screen.getByLabelText('Amount'), '10')
      await user.type(screen.getByLabelText('Reason'), 'Late delivery')
      await user.click(screen.getByRole('button', { name: 'Request refund' }))

      await waitFor(() => expect(screen.getByText('Could not request the refund')).toBeVisible())
      expect(requests).toHaveLength(1)
      expect(currentUrl(router)).toBe('/refunds/new')
      expect(screen.getByLabelText('Reason')).toHaveValue('Late delivery')
    })
  })
})
