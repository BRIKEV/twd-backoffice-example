import type { Ticket, TicketMessage } from '../../../src/features/tickets/types'
import { mockApi } from '../../support/api'
import { signInAs, users } from '../../support/session'
import {
  closedTicket,
  conversation,
  mockMessages,
  mockTicket,
  mockUpdateTicket,
  openTicket,
  urgentTicket,
} from './tickets.mocks'

const openDetail = (ticket: Ticket, messages: TicketMessage[] = conversation) => {
  mockTicket(ticket)
  mockMessages(ticket.id, messages)
  cy.visit(`/tickets/${ticket.id}`)
  cy.wait(['@getTicket', '@getMessages'])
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
  mockApi('sendReply', {
    method: 'POST',
    url: `/api/tickets/${ticketId}/messages`,
    response: status === 201 ? { ...reply, ticketId } : { message: 'boom' },
    status,
  })

describe('Tickets', () => {
  beforeEach(() => {
    signInAs(users.admin)
  })

  describe('Detail', () => {
    it('should show the ticket and the conversation with customer and agent messages apart', () => {
      openDetail(openTicket)

      cy.findByRole('heading', { name: /wrong address/, level: 1 }).should('contain.text', 'Open')
      cy.findByText(/^Ada Lovelace · 10 Nov 2026/).should('be.visible')
      cy.findByText('Medium').should('be.visible')

      cy.findByRole('list', { name: 'Conversation' }).find('li').should('have.length', 2)
      cy.findByRole('listitem', { name: 'Customer message from Ada Lovelace' })
        .should('contain.text', 'Can you help me?')
        .and('contain.text', 'Customer · Ada Lovelace · 10 Nov 2026')
      cy.findByRole('listitem', { name: 'Agent message from Sofia' }).should(
        'contain.text',
        'we are looking into it',
      )
      cy.findByRole('list', { name: 'Conversation' })
        .find('li')
        .first()
        .should('have.attr', 'aria-label', 'Customer message from Ada Lovelace')
    })

    it('should send a reply and move an open ticket to pending', () => {
      openDetail(openTicket)
      mockReply(1)
      mockUpdateTicket(openTicket, { status: 'pending' })

      cy.findByRole('button', { name: 'Send reply' }).should('be.disabled')
      cy.findByLabelText('Reply').type(`  ${reply.body}  `)
      cy.findByRole('button', { name: 'Send reply' }).click()

      cy.wait('@sendReply')
        .its('request.body')
        .should((body) => {
          expect(body).to.deep.include({ author: 'You', fromCustomer: false, body: reply.body })
          expect(body.createdAt).to.be.a('string')
        })
      cy.wait('@updateTicket').its('request.body').should('deep.equal', { status: 'pending' })

      cy.findByText('Reply sent').should('be.visible')
      cy.findByRole('listitem', { name: 'Agent message from You' }).should(
        'contain.text',
        reply.body,
      )
      cy.findByLabelText('Reply').should('have.value', '')
      cy.findByRole('heading', { name: /wrong address/, level: 1 }).should(
        'contain.text',
        'Pending',
      )
    })

    it('should keep a pending ticket pending when replying', () => {
      openDetail(urgentTicket, [])
      mockReply(2)
      mockUpdateTicket(urgentTicket, {})

      cy.findByText('No messages yet.').should('be.visible')
      cy.findByLabelText('Reply').type('On its way.')
      cy.findByRole('button', { name: 'Send reply' }).click()
      cy.wait('@sendReply')

      cy.findByRole('list', { name: 'Conversation' }).should('be.visible')
      cy.get('@updateTicket.all').should('have.length', 0)
    })

    it('should keep the text when the reply cannot be sent', () => {
      openDetail(openTicket)
      mockReply(1, 500)
      mockUpdateTicket(openTicket, { status: 'pending' })

      cy.findByLabelText('Reply').type('Call me back')
      cy.findByRole('button', { name: 'Send reply' }).click()
      cy.wait('@sendReply')

      cy.findByText('Could not send the reply. Try again.').should('be.visible')
      cy.findByLabelText('Reply').should('have.value', 'Call me back')
      cy.get('@updateTicket.all').should('have.length', 0)
    })

    it('should assign the ticket and unassign it again', () => {
      openDetail(openTicket)
      mockUpdateTicket(openTicket, { assignee: 'Marco' })

      cy.findByRole('combobox', { name: 'Assignee' }).should('contain.text', 'Unassigned')
      cy.findByRole('combobox', { name: 'Assignee' }).click()
      cy.findByRole('option', { name: 'Marco' }).click()

      cy.wait('@updateTicket').its('request.body').should('deep.equal', { assignee: 'Marco' })
      cy.findByText('Assigned to Marco').should('be.visible')
      cy.findByRole('combobox', { name: 'Assignee' }).should('contain.text', 'Marco')

      mockUpdateTicket(openTicket, { assignee: null })
      cy.findByRole('combobox', { name: 'Assignee' }).click()
      cy.findByRole('option', { name: 'Unassigned' }).click()

      cy.wait('@updateTicket').its('request.body').should('deep.equal', { assignee: null })
      cy.findByText('Ticket unassigned').should('be.visible')
    })

    it('should close a ticket and stop replies until it is reopened', () => {
      openDetail(openTicket)
      mockUpdateTicket(openTicket, { status: 'closed' })

      cy.findByRole('button', { name: 'Close ticket' }).click()

      cy.wait('@updateTicket').its('request.body').should('deep.equal', { status: 'closed' })
      cy.findByText('Ticket closed').should('be.visible')
      cy.findByLabelText('Reply').should('be.disabled')
      cy.findByText('Reopen the ticket to reply.').should('be.visible')
      cy.findByRole('button', { name: 'Send reply' }).should('be.disabled')
    })

    it('should reopen a closed ticket and allow replies again', () => {
      openDetail(closedTicket, [])
      mockUpdateTicket(closedTicket, { status: 'open' })

      cy.findByLabelText('Reply').should('be.disabled')
      cy.findByRole('button', { name: 'Reopen ticket' }).click()

      cy.wait('@updateTicket').its('request.body').should('deep.equal', { status: 'open' })
      cy.findByText('Ticket reopened').should('be.visible')
      cy.findByLabelText('Reply').should('be.enabled')
      cy.findByRole('button', { name: 'Close ticket' }).should('be.visible')
    })

    it('should tell the user when the ticket cannot be updated', () => {
      openDetail(openTicket)
      mockUpdateTicket(openTicket, {}, 500)

      cy.findByRole('button', { name: 'Close ticket' }).click()
      cy.wait('@updateTicket')

      cy.findByText('Could not update the ticket').should('be.visible')
      cy.findByRole('heading', { name: /wrong address/, level: 1 }).should('contain.text', 'Open')
    })

    it('should say the ticket does not exist when the server answers 404', () => {
      mockTicket(openTicket, 404)
      mockMessages(openTicket.id, [])
      cy.visit('/tickets/1')
      cy.wait('@getTicket')

      cy.findByRole('heading', { name: 'Ticket not found' }).should('be.visible')
      cy.findByRole('link', { name: 'Back to tickets' }).should('be.visible')
    })
  })
})
