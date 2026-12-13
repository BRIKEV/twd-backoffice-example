import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import type { Refund } from '@/features/refunds/types'

import { mockApi } from '../support/api'
import { renderApp } from '../support/render'
import { signInAs, users } from '../support/session'
import { approvedRefund, mockRefund, rejectedRefund, requestedRefund } from './refunds.mocks'

const openRefund = async (refund: Refund) => {
  mockRefund(refund)
  const view = renderApp(`/refunds/${refund.id}`)
  await screen.findByRole('heading', { name: new RegExp(`REF-${refund.id}`), level: 1 })
  return view
}

const mockChange = (refund: Refund, response: Refund | { message: string }, status = 200) =>
  mockApi({ method: 'PATCH', url: `/api/refunds/${refund.id}`, response, status })

describe('Refunds', () => {
  beforeEach(async () => {
    await signInAs(users.admin)
  })

  describe('Detail', () => {
    it('should show the refund, its order and why it was rejected', async () => {
      await openRefund(rejectedRefund)

      const heading = screen.getByRole('heading', { name: /REF-23/, level: 1 })
      expect(heading).toHaveTextContent('Rejected')
      expect(screen.getByText('Alan Turing · Requested 20 Jan 2026')).toBeVisible()
      expect(screen.getByRole('link', { name: 'ORD-1012' })).toHaveAttribute('href', '/orders/1012')
      expect(screen.getByText('€30.00')).toBeVisible()
      expect(screen.getByText('Outside the 30-day return window.')).toBeVisible()
      expect(screen.queryByRole('button', { name: 'Approve' })).toBeNull()
      expect(screen.queryByRole('button', { name: 'Mark as refunded' })).toBeNull()
    })

    it('should say the refund does not exist when the server answers 404', async () => {
      mockRefund(requestedRefund, 404)
      renderApp('/refunds/21')

      await waitFor(() =>
        expect(screen.getByRole('heading', { name: 'Refund not found' })).toBeVisible(),
      )
      expect(screen.getByRole('link', { name: 'Back to refunds' })).toBeVisible()
    })

    it('should approve a requested refund', async () => {
      const { user } = await openRefund(requestedRefund)
      const changes = mockChange(requestedRefund, { ...requestedRefund, status: 'approved' })

      await user.click(screen.getByRole('button', { name: 'Approve' }))

      // Sonner fades a toast in: wait until it is shown.
      await waitFor(() => expect(screen.getByText('REF-21 approved')).toBeVisible())
      expect(changes).toHaveLength(1)
      expect(changes[0].body).toEqual({ status: 'approved' })
      const heading = screen.getByRole('heading', { name: /REF-21/, level: 1 })
      await waitFor(() => expect(heading).toHaveTextContent('Approved'))
      expect(screen.getByRole('button', { name: 'Mark as refunded' })).toBeVisible()
      expect(screen.queryByRole('button', { name: 'Reject' })).toBeNull()
    })

    it('should reject a refund only with a note', async () => {
      const { user } = await openRefund(requestedRefund)
      const changes = mockChange(requestedRefund, {
        ...requestedRefund,
        status: 'rejected',
        rejectionNote: 'Damage caused by the customer.',
      })

      await user.click(screen.getByRole('button', { name: 'Reject' }))
      const dialog = await screen.findByRole('dialog', { name: 'Reject REF-21?' })
      await user.click(within(dialog).getByRole('button', { name: 'Reject refund' }))
      await waitFor(() =>
        expect(within(dialog).getByText('Explain why the refund is rejected')).toBeVisible(),
      )
      expect(changes).toHaveLength(0)

      await user.type(
        within(dialog).getByLabelText('Rejection note'),
        'Damage caused by the customer.',
      )
      await user.click(within(dialog).getByRole('button', { name: 'Reject refund' }))

      await waitFor(() => expect(screen.getByText('REF-21 rejected')).toBeVisible())
      expect(changes).toHaveLength(1)
      expect(changes[0].body).toEqual({
        status: 'rejected',
        rejectionNote: 'Damage caused by the customer.',
      })
      await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
      const heading = screen.getByRole('heading', { name: /REF-21/, level: 1 })
      expect(heading).toHaveTextContent('Rejected')
      expect(screen.getByText('Damage caused by the customer.')).toBeVisible()
    })

    it('should mark an approved refund as refunded', async () => {
      const { user } = await openRefund(approvedRefund)
      const changes = mockChange(approvedRefund, { ...approvedRefund, status: 'refunded' })

      await user.click(screen.getByRole('button', { name: 'Mark as refunded' }))

      await waitFor(() => expect(screen.getByText('REF-22 refunded')).toBeVisible())
      expect(changes).toHaveLength(1)
      expect(changes[0].body).toEqual({ status: 'refunded' })
      const heading = screen.getByRole('heading', { name: /REF-22/, level: 1 })
      await waitFor(() => expect(heading).toHaveTextContent('Refunded'))
      expect(screen.queryByRole('button', { name: 'Mark as refunded' })).toBeNull()
    })

    it('should keep the status and tell the user when the change fails', async () => {
      const { user } = await openRefund(approvedRefund)
      const changes = mockChange(approvedRefund, { message: 'boom' }, 500)

      await user.click(screen.getByRole('button', { name: 'Mark as refunded' }))

      await waitFor(() => expect(screen.getByText('Could not update REF-22')).toBeVisible())
      expect(changes).toHaveLength(1)
      const heading = screen.getByRole('heading', { name: /REF-22/, level: 1 })
      expect(heading).toHaveTextContent('Approved')
    })
  })
})
