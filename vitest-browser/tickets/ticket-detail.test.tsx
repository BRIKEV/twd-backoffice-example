import { screen, waitFor, within } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vite-plus/test'
import { userEvent as realUser } from 'vite-plus/test/browser/context'

import type { Ticket, TicketMessage } from '@/features/tickets/types'

import { mockApi } from '../support/api'
import { renderApp } from '../support/render'
import { signInAs, users } from '../support/session'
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
  mockTicket(ticket)
  mockMessages(ticket.id, messages)
  const view = renderApp(`/tickets/${ticket.id}`)
  await screen.findByRole('heading', { name: new RegExp(ticket.subject), level: 1 })
  await waitFor(() => expect(screen.queryByLabelText('Loading conversation')).toBeNull())
  return view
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
  mockApi({
    method: 'POST',
    url: `/api/tickets/${ticketId}/messages`,
    response: status === 201 ? { ...reply, ticketId } : { message: 'boom' },
    status,
  })

describe('Tickets', () => {
  beforeEach(async () => {
    await signInAs(users.admin)
  })

  describe('Detail', () => {
    it('should show the ticket and the conversation with customer and agent messages apart', async () => {
      await openDetail(openTicket)

      const heading = screen.getByRole('heading', { name: /wrong address/, level: 1 })
      expect(heading).toHaveTextContent('Open')
      expect(screen.getByText(/^Ada Lovelace · 10 Nov 2026/)).toBeVisible()
      expect(screen.getByText('Medium')).toBeVisible()

      const messages = within(screen.getByRole('list', { name: 'Conversation' })).getAllByRole(
        'listitem',
      )
      expect(messages).toHaveLength(2)
      const customer = screen.getByRole('listitem', { name: 'Customer message from Ada Lovelace' })
      expect(customer).toHaveTextContent('Can you help me?')
      expect(customer).toHaveTextContent('Customer · Ada Lovelace · 10 Nov 2026')
      const agent = screen.getByRole('listitem', { name: 'Agent message from Sofia' })
      expect(agent).toHaveTextContent('we are looking into it')
      expect(messages[0]).toBe(customer)
    })
    it('should send a reply and move an open ticket to pending', async () => {
      const { user } = await openDetail(openTicket)
      const sent = mockReply(1)
      const updates = mockUpdateTicket(openTicket, { status: 'pending' })

      const send = screen.getByRole('button', { name: 'Send reply' })
      expect(send).toBeDisabled()
      await user.type(screen.getByLabelText('Reply'), `  ${reply.body}  `)
      await user.click(send)

      await waitFor(() => expect(screen.getByText('Reply sent')).toBeVisible())
      expect(sent).toHaveLength(1)
      expect(sent[0]!.body).toMatchObject({ author: 'You', fromCustomer: false, body: reply.body })
      expect(sent[0]!.body).toHaveProperty('createdAt', expect.any(String))
      const agent = screen.getByRole('listitem', { name: 'Agent message from You' })
      expect(agent).toHaveTextContent(reply.body)
      expect(screen.getByLabelText('Reply')).toHaveValue('')
      await waitFor(() =>
        expect(screen.getByRole('heading', { name: /wrong address/, level: 1 })).toHaveTextContent(
          'Pending',
        ),
      )
      expect(updates.map((request) => request.body)).toEqual([{ status: 'pending' }])
    })

    it('should keep a pending ticket pending when replying', async () => {
      const { user } = await openDetail(urgentTicket, [])
      const sent = mockReply(2)
      const updates = mockUpdateTicket(urgentTicket, {})

      expect(screen.getByText('No messages yet.')).toBeVisible()
      await user.type(screen.getByLabelText('Reply'), 'On its way.')
      await user.click(screen.getByRole('button', { name: 'Send reply' }))

      await waitFor(() => expect(screen.getByRole('list', { name: 'Conversation' })).toBeVisible())
      expect(sent).toHaveLength(1)
      expect(updates).toHaveLength(0)
    })

    it('should keep the text when the reply cannot be sent', async () => {
      const { user } = await openDetail(openTicket)
      const sent = mockReply(1, 500)
      const updates = mockUpdateTicket(openTicket, { status: 'pending' })

      await user.type(screen.getByLabelText('Reply'), 'Call me back')
      await user.click(screen.getByRole('button', { name: 'Send reply' }))

      await waitFor(() =>
        expect(screen.getByText('Could not send the reply. Try again.')).toBeVisible(),
      )
      expect(sent).toHaveLength(1)
      expect(screen.getByLabelText('Reply')).toHaveValue('Call me back')
      expect(updates).toHaveLength(0)
    })

    it('should assign the ticket and unassign it again', async () => {
      await openDetail(openTicket)
      const assigned = mockUpdateTicket(openTicket, { assignee: 'Marco' })

      expect(screen.getByRole('combobox', { name: 'Assignee' })).toHaveTextContent('Unassigned')
      await realUser.click(screen.getByRole('combobox', { name: 'Assignee' }))
      await realUser.click(await screen.findByRole('option', { name: 'Marco' }))

      await waitFor(() => expect(screen.getByText('Assigned to Marco')).toBeVisible())
      expect(assigned.map((request) => request.body)).toEqual([{ assignee: 'Marco' }])
      expect(screen.getByRole('combobox', { name: 'Assignee' })).toHaveTextContent('Marco')

      const unassigned = mockUpdateTicket(openTicket, { assignee: null })
      await realUser.click(screen.getByRole('combobox', { name: 'Assignee' }))
      await realUser.click(await screen.findByRole('option', { name: 'Unassigned' }))

      await waitFor(() => expect(screen.getByText('Ticket unassigned')).toBeVisible())
      expect(unassigned.map((request) => request.body)).toEqual([{ assignee: null }])
    })

    it('should close a ticket and stop replies until it is reopened', async () => {
      const { user } = await openDetail(openTicket)
      const closed = mockUpdateTicket(openTicket, { status: 'closed' })

      await user.click(screen.getByRole('button', { name: 'Close ticket' }))

      await waitFor(() => expect(screen.getByText('Ticket closed')).toBeVisible())
      expect(closed.map((request) => request.body)).toEqual([{ status: 'closed' }])
      expect(screen.getByLabelText('Reply')).toBeDisabled()
      expect(screen.getByText('Reopen the ticket to reply.')).toBeVisible()
      expect(screen.getByRole('button', { name: 'Send reply' })).toBeDisabled()
    })

    it('should reopen a closed ticket and allow replies again', async () => {
      const { user } = await openDetail(closedTicket, [])
      const reopened = mockUpdateTicket(closedTicket, { status: 'open' })

      expect(screen.getByLabelText('Reply')).toBeDisabled()
      await user.click(screen.getByRole('button', { name: 'Reopen ticket' }))

      await waitFor(() => expect(screen.getByText('Ticket reopened')).toBeVisible())
      expect(reopened.map((request) => request.body)).toEqual([{ status: 'open' }])
      expect(screen.getByLabelText('Reply')).toBeEnabled()
      expect(screen.getByRole('button', { name: 'Close ticket' })).toBeVisible()
    })

    it('should tell the user when the ticket cannot be updated', async () => {
      const { user } = await openDetail(openTicket)
      const updates = mockUpdateTicket(openTicket, {}, 500)

      await user.click(screen.getByRole('button', { name: 'Close ticket' }))

      await waitFor(() => expect(screen.getByText('Could not update the ticket')).toBeVisible())
      expect(updates).toHaveLength(1)
      expect(screen.getByRole('heading', { name: /wrong address/, level: 1 })).toHaveTextContent(
        'Open',
      )
    })

    it('should say the ticket does not exist when the server answers 404', async () => {
      mockTicket(openTicket, 404)
      mockMessages(openTicket.id, [])
      renderApp('/tickets/1')

      await waitFor(() =>
        expect(screen.getByRole('heading', { name: 'Ticket not found' })).toBeVisible(),
      )
      expect(screen.getByRole('link', { name: 'Back to tickets' })).toBeVisible()
    })
  })
})
