import { expect, screenDom, screenDomGlobal, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

import type { Refund } from '../types'
import { approvedRefund, mockRefund, rejectedRefund, requestedRefund } from './refunds.mocks'

const openRefund = async (refund: Refund) => {
  await mockRefund(refund)
  await twd.visit(`/refunds/${refund.id}`)
  await twd.waitForRequest('getRefund')
}

const mockChange = (refund: Refund, response: Refund | { message: string }, status = 200) =>
  twd.mockRequest('changeRefund', {
    method: 'PATCH',
    url: `/api/refunds/${refund.id}`,
    response,
    status,
  })

describe('Refunds', () => {
  beforeEach(async () => {
    twd.clearRequestMockRules()
    await signInAs(users.admin)
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  describe('Detail', () => {
    it('should show the refund, its order and why it was rejected', async () => {
      await openRefund(rejectedRefund)

      const heading = await screenDom.findByRole('heading', { name: /REF-23/, level: 1 })
      twd.should(heading, 'contain.text', 'Rejected')
      twd.should(await screenDom.findByText('Alan Turing · Requested 20 Jan 2026'), 'be.visible')
      twd.should(
        await screenDom.findByRole('link', { name: 'ORD-1012' }),
        'have.attr',
        'href',
        '/orders/1012',
      )
      twd.should(await screenDom.findByText('€30.00'), 'be.visible')
      twd.should(await screenDom.findByText('Outside the 30-day return window.'), 'be.visible')
      expect(screenDom.queryByRole('button', { name: 'Approve' })).to.equal(null)
      expect(screenDom.queryByRole('button', { name: 'Mark as refunded' })).to.equal(null)
    })

    it('should say the refund does not exist when the server answers 404', async () => {
      await mockRefund(requestedRefund, 404)
      await twd.visit('/refunds/21')
      await twd.waitForRequest('getRefund')

      twd.should(await screenDom.findByRole('heading', { name: 'Refund not found' }), 'be.visible')
      twd.should(await screenDom.findByRole('link', { name: 'Back to refunds' }), 'be.visible')
    })

    it('should approve a requested refund', async () => {
      await openRefund(requestedRefund)
      await mockChange(requestedRefund, { ...requestedRefund, status: 'approved' })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Approve' }))
      const rule = await twd.waitForRequest('changeRefund')

      expect(rule.request).to.deep.equal({ status: 'approved' })
      twd.should(await screenDom.findByText('REF-21 approved'), 'be.visible')
      const heading = await screenDom.findByRole('heading', { name: /REF-21/, level: 1 })
      twd.should(heading, 'contain.text', 'Approved')
      twd.should(await screenDom.findByRole('button', { name: 'Mark as refunded' }), 'be.visible')
      expect(screenDom.queryByRole('button', { name: 'Reject' })).to.equal(null)
    })

    it('should reject a refund only with a note', async () => {
      await openRefund(requestedRefund)
      await mockChange(requestedRefund, {
        ...requestedRefund,
        status: 'rejected',
        rejectionNote: 'Damage caused by the customer.',
      })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Reject' }))
      await screenDomGlobal.findByRole('dialog', { name: 'Reject REF-21?' })
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Reject refund' }))
      twd.should(
        await screenDomGlobal.findByText('Explain why the refund is rejected'),
        'be.visible',
      )
      expect(twd.getRequestCount('changeRefund')).to.equal(0)

      await userEvent.type(
        await screenDomGlobal.findByLabelText('Rejection note'),
        'Damage caused by the customer.',
      )
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Reject refund' }))
      const rule = await twd.waitForRequest('changeRefund')

      expect(rule.request).to.deep.equal({
        status: 'rejected',
        rejectionNote: 'Damage caused by the customer.',
      })
      twd.should(await screenDom.findByText('REF-21 rejected'), 'be.visible')
      await twd.waitFor(() => {
        expect(screenDomGlobal.queryByRole('dialog')).to.equal(null)
      })
      const heading = await screenDom.findByRole('heading', { name: /REF-21/, level: 1 })
      twd.should(heading, 'contain.text', 'Rejected')
      twd.should(await screenDom.findByText('Damage caused by the customer.'), 'be.visible')
    })

    it('should mark an approved refund as refunded', async () => {
      await openRefund(approvedRefund)
      await mockChange(approvedRefund, { ...approvedRefund, status: 'refunded' })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Mark as refunded' }))
      const rule = await twd.waitForRequest('changeRefund')

      expect(rule.request).to.deep.equal({ status: 'refunded' })
      twd.should(await screenDom.findByText('REF-22 refunded'), 'be.visible')
      const heading = await screenDom.findByRole('heading', { name: /REF-22/, level: 1 })
      twd.should(heading, 'contain.text', 'Refunded')
      expect(screenDom.queryByRole('button', { name: 'Mark as refunded' })).to.equal(null)
    })

    it('should keep the status and tell the user when the change fails', async () => {
      await openRefund(approvedRefund)
      await mockChange(approvedRefund, { message: 'boom' }, 500)

      await userEvent.click(await screenDom.findByRole('button', { name: 'Mark as refunded' }))
      await twd.waitForRequest('changeRefund')

      twd.should(await screenDom.findByText('Could not update REF-22'), 'be.visible')
      const heading = await screenDom.findByRole('heading', { name: /REF-22/, level: 1 })
      twd.should(heading, 'contain.text', 'Approved')
    })
  })
})
