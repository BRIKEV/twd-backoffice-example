import { expect, screenDom, screenDomGlobal, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

import type { Ticket, TicketMessage } from '../types'
import {
  closedTicket,
  conversation,
  mockMessages,
  mockTicket,
  mockUpdateTicket,
  openTicket,
  urgentTicket,
} from './tickets.mocks'

const openDetail = async (ticket: Ticket, messages: TicketMessage[] = conversation) => {
  await mockTicket(ticket)
  await mockMessages(ticket.id, messages)
  await twd.visit(`/tickets/${ticket.id}`)
  await twd.waitForRequests(['getTicket', 'getMessages'])
}

const reply: TicketMessage = {
  id: 3,
  ticketId: 1,
  author: 'You',
  fromCustomer: false,
  body: 'We fixed the address, a new invoice is on its way.',
  createdAt: '2026-11-12T08:00:00.000Z',
}

const mockReply = (ticketId: number, status = 201) =>
  twd.mockRequest('sendReply', {
    method: 'POST',
    url: `/api/tickets/${ticketId}/messages`,
    response: status === 201 ? { ...reply, ticketId } : { message: 'boom' },
    status,
  })

describe('Tickets', () => {
  beforeEach(async () => {
    twd.clearRequestMockRules()
    await signInAs(users.admin)
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  describe('Detail', () => {
    it('should show the ticket and the conversation with customer and agent messages apart', async () => {
      await openDetail(openTicket)

      const heading = await screenDom.findByRole('heading', { name: /wrong address/, level: 1 })
      twd.should(heading, 'contain.text', 'Open')
      twd.should(await screenDom.findByText(/^Ada Lovelace · 10 Nov 2026/), 'be.visible')
      twd.should(await screenDom.findByText('Medium'), 'be.visible')

      const list = await screenDom.findByRole('list', { name: 'Conversation' })
      const messages = list.querySelectorAll('li')
      expect(messages).to.have.length(2)
      const customer = await screenDom.findByRole('listitem', {
        name: 'Customer message from Ada Lovelace',
      })
      twd.should(customer, 'contain.text', 'Can you help me?')
      twd.should(customer, 'contain.text', 'Customer · Ada Lovelace · 10 Nov 2026')
      const agent = await screenDom.findByRole('listitem', { name: 'Agent message from Sofia' })
      twd.should(agent, 'contain.text', 'we are looking into it')
      expect(messages[0]).to.equal(customer)
    })

    it('should send a reply and move an open ticket to pending', async () => {
      await openDetail(openTicket)
      await mockReply(1)
      await mockUpdateTicket(openTicket, { status: 'pending' })

      const send = await screenDom.findByRole('button', { name: 'Send reply' })
      twd.should(send, 'be.disabled')
      await userEvent.type(await screenDom.findByLabelText('Reply'), `  ${reply.body}  `)
      await userEvent.click(send)

      const sent = await twd.waitForRequest('sendReply')
      expect(sent.request).to.deep.include({ author: 'You', fromCustomer: false, body: reply.body })
      expect(sent.request.createdAt).to.be.a('string')
      const update = await twd.waitForRequest('updateTicket')
      expect(update.request).to.deep.equal({ status: 'pending' })

      twd.should(await screenDom.findByText('Reply sent'), 'be.visible')
      const agent = await screenDom.findByRole('listitem', { name: 'Agent message from You' })
      twd.should(agent, 'contain.text', reply.body)
      twd.should(await screenDom.findByLabelText('Reply'), 'have.value', '')
      const heading = await screenDom.findByRole('heading', { name: /wrong address/, level: 1 })
      twd.should(heading, 'contain.text', 'Pending')
    })

    it('should keep a pending ticket pending when replying', async () => {
      await openDetail(urgentTicket, [])
      await mockReply(2)
      await mockUpdateTicket(urgentTicket, {})

      twd.should(await screenDom.findByText('No messages yet.'), 'be.visible')
      await userEvent.type(await screenDom.findByLabelText('Reply'), 'On its way.')
      await userEvent.click(await screenDom.findByRole('button', { name: 'Send reply' }))
      await twd.waitForRequest('sendReply')

      twd.should(await screenDom.findByRole('list', { name: 'Conversation' }), 'be.visible')
      expect(twd.getRequestCount('updateTicket')).to.equal(0)
    })

    it('should keep the text when the reply cannot be sent', async () => {
      await openDetail(openTicket)
      await mockReply(1, 500)
      await mockUpdateTicket(openTicket, { status: 'pending' })

      await userEvent.type(await screenDom.findByLabelText('Reply'), 'Call me back')
      await userEvent.click(await screenDom.findByRole('button', { name: 'Send reply' }))
      await twd.waitForRequest('sendReply')

      twd.should(await screenDom.findByText('Could not send the reply. Try again.'), 'be.visible')
      twd.should(await screenDom.findByLabelText('Reply'), 'have.value', 'Call me back')
      expect(twd.getRequestCount('updateTicket')).to.equal(0)
    })

    it('should assign the ticket and unassign it again', async () => {
      await openDetail(openTicket)
      await mockUpdateTicket(openTicket, { assignee: 'Marco' })

      twd.should(
        await screenDom.findByRole('combobox', { name: 'Assignee' }),
        'contain.text',
        'Unassigned',
      )
      await userEvent.click(await screenDom.findByRole('combobox', { name: 'Assignee' }))
      await userEvent.click(await screenDomGlobal.findByRole('option', { name: 'Marco' }))
      const assigned = await twd.waitForRequest('updateTicket')

      expect(assigned.request).to.deep.equal({ assignee: 'Marco' })
      twd.should(await screenDom.findByText('Assigned to Marco'), 'be.visible')
      twd.should(
        await screenDom.findByRole('combobox', { name: 'Assignee' }),
        'contain.text',
        'Marco',
      )

      await mockUpdateTicket(openTicket, { assignee: null })
      await userEvent.click(await screenDom.findByRole('combobox', { name: 'Assignee' }))
      await userEvent.click(await screenDomGlobal.findByRole('option', { name: 'Unassigned' }))
      const unassigned = await twd.waitForRequest('updateTicket')

      expect(unassigned.request).to.deep.equal({ assignee: null })
      twd.should(await screenDom.findByText('Ticket unassigned'), 'be.visible')
    })

    it('should close a ticket and stop replies until it is reopened', async () => {
      await openDetail(openTicket)
      await mockUpdateTicket(openTicket, { status: 'closed' })

      await userEvent.click(await screenDom.findByRole('button', { name: 'Close ticket' }))
      const closed = await twd.waitForRequest('updateTicket')

      expect(closed.request).to.deep.equal({ status: 'closed' })
      twd.should(await screenDom.findByText('Ticket closed'), 'be.visible')
      twd.should(await screenDom.findByLabelText('Reply'), 'be.disabled')
      twd.should(await screenDom.findByText('Reopen the ticket to reply.'), 'be.visible')
      twd.should(await screenDom.findByRole('button', { name: 'Send reply' }), 'be.disabled')
    })

    it('should reopen a closed ticket and allow replies again', async () => {
      await openDetail(closedTicket, [])
      await mockUpdateTicket(closedTicket, { status: 'open' })

      twd.should(await screenDom.findByLabelText('Reply'), 'be.disabled')
      await userEvent.click(await screenDom.findByRole('button', { name: 'Reopen ticket' }))
      const reopened = await twd.waitForRequest('updateTicket')

      expect(reopened.request).to.deep.equal({ status: 'open' })
      twd.should(await screenDom.findByText('Ticket reopened'), 'be.visible')
      twd.should(await screenDom.findByLabelText('Reply'), 'be.enabled')
      twd.should(await screenDom.findByRole('button', { name: 'Close ticket' }), 'be.visible')
    })

    it('should tell the user when the ticket cannot be updated', async () => {
      await openDetail(openTicket)
      await mockUpdateTicket(openTicket, {}, 500)

      await userEvent.click(await screenDom.findByRole('button', { name: 'Close ticket' }))
      await twd.waitForRequest('updateTicket')

      twd.should(await screenDom.findByText('Could not update the ticket'), 'be.visible')
      const heading = await screenDom.findByRole('heading', { name: /wrong address/, level: 1 })
      twd.should(heading, 'contain.text', 'Open')
    })

    it('should say the ticket does not exist when the server answers 404', async () => {
      await mockTicket(openTicket, 404)
      await mockMessages(openTicket.id, [])
      await twd.visit('/tickets/1')
      await twd.waitForRequest('getTicket')

      twd.should(await screenDom.findByRole('heading', { name: 'Ticket not found' }), 'be.visible')
      twd.should(await screenDom.findByRole('link', { name: 'Back to tickets' }), 'be.visible')
    })
  })
})
