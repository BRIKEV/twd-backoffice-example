import { signInAs, users } from '../../support/session'
import {
  BOARD_URL,
  closedTicket,
  conversation,
  LIST_URL,
  mockMessages,
  mockTicket,
  mockTickets,
  mockUpdateTicket,
  openTicket,
  urgentTicket,
} from './tickets.mocks'

const column = (name: string) => cy.findByRole('region', { name })

const center = (element: JQuery<HTMLElement>) => {
  const rect = element[0].getBoundingClientRect()
  return { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 }
}

const pointer = { button: 0, pointerId: 1, isPrimary: true, scrollBehavior: false } as const

/**
 * Presses the pointer on the card's handle, moves it over the column and lets go. dnd-kit listens
 * for the moves on the handle itself, so every event is fired there with the column's coordinates.
 */
const dragTo = (subject: string, columnName: string) => {
  column(columnName).then((target) => {
    const to = center(target)
    cy.findByRole('button', { name: `Move "${subject}"` }).then((handle) => {
      const from = center(handle)
      cy.wrap(handle)
        .trigger('pointerdown', { ...pointer, ...from })
        .trigger('pointermove', { ...pointer, clientX: from.clientX + 10, clientY: from.clientY })
        .trigger('pointermove', { ...pointer, ...to })
        .trigger('pointerup', { ...pointer, ...to })
    })
  })
}

const openBoard = () => {
  mockTickets([openTicket, urgentTicket, closedTicket], { url: BOARD_URL })
  cy.visit('/tickets/board')
  column('Open').should('contain.text', openTicket.subject)
}

describe('Tickets', () => {
  describe('Board', () => {
    beforeEach(() => {
      signInAs(users.admin)
    })

    it('should show each ticket in the column of its status', () => {
      openBoard()

      column('Open').should('contain.text', openTicket.subject)
      column('Pending').should('contain.text', urgentTicket.subject)
      column('Closed').should('contain.text', closedTicket.subject)
      column('Open').should('not.contain.text', urgentTicket.subject)
    })

    it('should change the status of a ticket dragged to another column', () => {
      openBoard()
      mockUpdateTicket(openTicket, { status: 'pending' })

      dragTo(openTicket.subject, 'Pending')

      cy.wait('@updateTicket').its('request.body').should('deep.equal', { status: 'pending' })
      column('Pending').should('contain.text', openTicket.subject)
      column('Open').should('not.contain.text', openTicket.subject)
      column('Open').should('contain.text', 'No tickets')
    })

    it('should move a ticket with the keyboard', () => {
      openBoard()
      mockUpdateTicket(urgentTicket, { status: 'closed' })

      cy.findByRole('button', { name: `Move "${urgentTicket.subject}"` })
        .focus()
        .type(' ')
      cy.focused().type('{rightArrow}')
      cy.focused().type(' ')

      cy.wait('@updateTicket').its('request.body').should('deep.equal', { status: 'closed' })
      column('Closed').should('contain.text', urgentTicket.subject)
    })

    it('should cancel a keyboard move with escape', () => {
      openBoard()
      mockUpdateTicket(openTicket, { status: 'pending' })

      cy.findByRole('button', { name: `Move "${openTicket.subject}"` })
        .focus()
        .type(' ')
      cy.focused().type('{rightArrow}')
      cy.focused().type('{esc}')

      cy.findByText(`Moving "${openTicket.subject}" was cancelled.`).should('exist')
      column('Open').should('contain.text', openTicket.subject)
      cy.get('@updateTicket.all').should('have.length', 0)
    })

    it('should not send anything when a ticket is dropped in its own column', () => {
      openBoard()
      mockUpdateTicket(openTicket, { status: 'open' })

      dragTo(openTicket.subject, 'Open')

      cy.findByText(`"${openTicket.subject}" was dropped in Open.`).should('exist')
      column('Open').should('contain.text', openTicket.subject)
      cy.get('@updateTicket.all').should('have.length', 0)
    })

    it('should put the ticket back when its status cannot be changed', () => {
      openBoard()
      mockUpdateTicket(closedTicket, {}, 500)

      dragTo(closedTicket.subject, 'Open')
      cy.wait('@updateTicket')

      cy.findByText(`Could not move "${closedTicket.subject}" to Open`).should('be.visible')
      column('Closed').should('contain.text', closedTicket.subject)
      column('Open').should('not.contain.text', closedTicket.subject)
    })

    it('should open a ticket from its card', () => {
      openBoard()
      mockTicket(openTicket)
      mockMessages(openTicket.id, conversation)

      cy.findByRole('link', { name: openTicket.subject }).click()

      cy.findByRole('heading', { name: /wrong address/, level: 1 }).should('be.visible')
      cy.wait('@getMessages')
    })

    it('should switch between the list and the board', () => {
      mockTickets([openTicket], { url: LIST_URL })
      cy.visit('/tickets')

      mockTickets([openTicket, urgentTicket], { url: BOARD_URL })
      cy.findByRole('link', { name: 'Board view' }).click()
      column('Pending').should('contain.text', urgentTicket.subject)

      mockTickets([openTicket], { url: LIST_URL })
      cy.findByRole('link', { name: 'List view' }).click()
      cy.findByRole('row', { name: new RegExp(openTicket.subject) }).should('be.visible')
    })

    it('should say there are no tickets yet', () => {
      mockTickets([], { url: BOARD_URL })
      cy.visit('/tickets/board')

      cy.findByText('No tickets yet').should('be.visible')
    })

    it('should show an error when the tickets cannot be loaded and load them again', () => {
      mockTickets([], { url: BOARD_URL, status: 500 })
      cy.visit('/tickets/board')

      cy.findByRole('alert').should('contain.text', 'Could not load tickets')

      mockTickets([openTicket], { url: BOARD_URL })
      cy.findByRole('button', { name: 'Retry' }).click()

      column('Open').should('contain.text', openTicket.subject)
    })
  })
})
