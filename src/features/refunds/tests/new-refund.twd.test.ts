import { expect, screenDom, screenDomGlobal, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

import type { Refund } from '../types'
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

const openForm = async () => {
  await mockRefundableOrders()
  await twd.visit('/refunds/new')
  await twd.waitForRequest('getRefundableOrders')
}

const chooseOrder = async (name: RegExp) => {
  await userEvent.click(await screenDom.findByRole('combobox', { name: 'Order' }))
  await userEvent.click(await screenDomGlobal.findByRole('option', { name }))
}

describe('Refunds', () => {
  beforeEach(async () => {
    twd.clearRequestMockRules()
    await signInAs(users.admin)
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  describe('Requesting a refund', () => {
    it('should request a refund for a paid order and open it', async () => {
      await openForm()
      await twd.mockRequest('createRefund', {
        method: 'POST',
        url: '/api/refunds',
        response: created,
        status: 201,
      })
      await mockRefund(created)

      await chooseOrder(/ORD-1010 · Ada Lovelace/)
      twd.should(await screenDom.findByText('Order total €274.00'), 'be.visible')
      await userEvent.type(await screenDom.findByLabelText('Amount'), '25')
      await userEvent.type(
        await screenDom.findByLabelText('Reason'),
        '  Cables missing from the box  ',
      )
      await userEvent.click(await screenDom.findByRole('button', { name: 'Request refund' }))
      const rule = await twd.waitForRequest('createRefund')

      expect(rule.request).to.deep.include({
        orderId: 1010,
        customerName: 'Ada Lovelace',
        amount: 25,
        reason: 'Cables missing from the box',
        status: 'requested',
      })
      expect(rule.request.requestedAt).to.be.a('string')
      await twd.waitForRequest('getRefund')
      twd.should(await screenDom.findByText('REF-31 requested'), 'be.visible')
      await twd.url().should('contain.url', '/refunds/31')
      const heading = await screenDom.findByRole('heading', { name: /REF-31/, level: 1 })
      twd.should(heading, 'contain.text', 'Requested')
    })

    it('should not send anything while the form is invalid', async () => {
      await openForm()
      await twd.mockRequest('createRefund', {
        method: 'POST',
        url: '/api/refunds',
        response: created,
        status: 201,
      })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Request refund' }))
      twd.should(await screenDom.findByText('Choose an order'), 'be.visible')
      twd.should(await screenDom.findByText('Enter an amount'), 'be.visible')
      twd.should(await screenDom.findByText('Enter a reason'), 'be.visible')

      await chooseOrder(/ORD-1011 · Grace Hopper/)
      await userEvent.type(await screenDom.findByLabelText('Amount'), '60')
      await userEvent.type(await screenDom.findByLabelText('Reason'), 'Too dim')
      await userEvent.click(await screenDom.findByRole('button', { name: 'Request refund' }))
      twd.should(await screenDom.findByText('Cannot be more than the order total'), 'be.visible')

      await userEvent.clear(await screenDom.findByLabelText('Amount'))
      await userEvent.type(await screenDom.findByLabelText('Amount'), '-1')
      await userEvent.click(await screenDom.findByRole('button', { name: 'Request refund' }))
      twd.should(await screenDom.findByText('Must be more than zero'), 'be.visible')
      expect(twd.getRequestCount('createRefund')).to.equal(0)
    })

    it('should keep what the user typed when the server rejects the refund', async () => {
      await openForm()
      await twd.mockRequest('createRefund', {
        method: 'POST',
        url: '/api/refunds',
        response: { message: 'boom' },
        status: 500,
      })

      await chooseOrder(/ORD-1010/)
      await userEvent.type(await screenDom.findByLabelText('Amount'), '10')
      await userEvent.type(await screenDom.findByLabelText('Reason'), 'Late delivery')
      await userEvent.click(await screenDom.findByRole('button', { name: 'Request refund' }))
      await twd.waitForRequest('createRefund')

      twd.should(await screenDom.findByText('Could not request the refund'), 'be.visible')
      await twd.url().should('contain.url', '/refunds/new')
      twd.should(await screenDom.findByLabelText('Reason'), 'have.value', 'Late delivery')
    })
  })
})
