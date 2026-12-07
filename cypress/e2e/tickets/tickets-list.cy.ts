import { signInAs, users } from '../../support/session'
import {
  closedTicket,
  LIST_URL,
  mockMessages,
  mockTicket,
  mockTickets,
  openTicket,
  urgentTicket,
} from './tickets.mocks'

describe('Tickets', () => {
  beforeEach(() => {
    signInAs(users.admin)
  })

  describe('List', () => {
    it('should show the newest tickets first with customer, priority, status, assignee and date', () => {
      mockTickets([urgentTicket, openTicket], { url: LIST_URL })
      cy.visit('/tickets')
      cy.wait('@getTickets')

      cy.findByRole('row', { name: /Where is my order\?/ })
        .should('contain.text', 'Grace Hopper')
        .and('contain.text', 'Urgent')
        .and('contain.text', 'Pending')
        .and('contain.text', 'Sofia')
        .and('contain.text', '11 Nov 2026')
      cy.findByRole('row', { name: /wrong address/ })
        .should('contain.text', 'Unassigned')
        .and('contain.text', 'Open')
      cy.findByText('Showing 1–2 of 2 tickets').should('be.visible')
    })

    it('should search on the server and keep the term in the URL', () => {
      mockTickets([urgentTicket, openTicket])
      cy.visit('/tickets')
      cy.wait('@getTickets')

      mockTickets([openTicket], { url: `${LIST_URL}&q=invoice` })
      cy.findByLabelText('Search tickets').type('invoice')
      cy.findByRole('button', { name: 'Search' }).click()
      cy.wait('@getTickets')

      cy.findByRole('row', { name: /Where is my order/ }).should('not.exist')
      cy.findByRole('row', { name: /wrong address/ }).should('be.visible')
      cy.location('search').should('eq', '?search=invoice')
    })

    it('should filter by status, priority and assignee', () => {
      mockTickets([urgentTicket, openTicket, closedTicket])
      cy.visit('/tickets')
      cy.wait('@getTickets')

      mockTickets([urgentTicket, openTicket], { url: `${LIST_URL}&status=pending` })
      cy.findByRole('combobox', { name: 'Filter by status' }).click()
      cy.findByRole('option', { name: 'Pending' }).click()
      cy.wait('@getTickets')

      mockTickets([urgentTicket, openTicket], {
        url: `${LIST_URL}&status=pending&priority=urgent`,
      })
      cy.findByRole('combobox', { name: 'Filter by priority' }).click()
      cy.findByRole('option', { name: 'Urgent' }).click()
      cy.wait('@getTickets')

      mockTickets([urgentTicket], {
        url: `${LIST_URL}&status=pending&priority=urgent&assignee=Sofia`,
      })
      cy.findByRole('combobox', { name: 'Filter by assignee' }).click()
      cy.findByRole('option', { name: 'Sofia' }).click()
      cy.wait('@getTickets')

      cy.findByRole('row', { name: /wrong address/ }).should('not.exist')
      cy.findByRole('row', { name: /Where is my order/ }).should('be.visible')
      cy.location('search').should('eq', '?status=pending&priority=urgent&assignee=Sofia')
    })

    it('should read the filters from the URL when the page is opened', () => {
      mockTickets([closedTicket], {
        url: `${LIST_URL}&q=refund&status=closed&priority=low&assignee=Marco`,
      })
      cy.visit('/tickets?search=refund&status=closed&priority=low&assignee=Marco')
      cy.wait('@getTickets')

      cy.findByRole('row', { name: /Refund/ }).should('be.visible')
      cy.findByLabelText('Search tickets').should('have.value', 'refund')
      cy.findByRole('combobox', { name: 'Filter by status' }).should('contain.text', 'Closed')
      cy.findByRole('combobox', { name: 'Filter by priority' }).should('contain.text', 'Low')
      cy.findByRole('combobox', { name: 'Filter by assignee' }).should('contain.text', 'Marco')
    })

    it('should move between pages', () => {
      mockTickets([openTicket], { total: 12 })
      cy.visit('/tickets')
      cy.wait('@getTickets')

      mockTickets([closedTicket], { url: '/api/tickets?_page=2&_limit=10', total: 12 })
      cy.findByRole('button', { name: 'Next' }).click()
      cy.wait('@getTickets')

      cy.findByText('Showing 11–12 of 12 tickets').should('be.visible')
      cy.findByRole('row', { name: /Refund/ }).should('be.visible')
      cy.location('search').should('eq', '?page=2')
    })

    it('should say there are no tickets and offer to clear the filters', () => {
      mockTickets([])
      cy.visit('/tickets?priority=urgent')
      cy.wait('@getTickets')

      cy.findByText('No tickets match your filters').should('be.visible')

      mockTickets([], { url: LIST_URL })
      cy.findByRole('button', { name: 'Clear filters' }).click()
      cy.wait('@getTickets')

      cy.findByText('No tickets yet').should('be.visible')
    })

    it('should show an error when the list fails and load it again on retry', () => {
      mockTickets([], { status: 500 })
      cy.visit('/tickets')
      cy.wait('@getTickets')

      cy.findByRole('alert').should('contain.text', 'Could not load tickets')

      mockTickets([openTicket])
      cy.findByRole('button', { name: 'Retry' }).click()
      cy.wait('@getTickets')

      cy.findByRole('row', { name: /wrong address/ }).should('be.visible')
      cy.findByRole('alert').should('not.exist')
    })

    it('should open a ticket from its subject', () => {
      mockTickets([openTicket])
      mockTicket(openTicket)
      mockMessages(openTicket.id, [])
      cy.visit('/tickets')
      cy.wait('@getTickets')

      cy.findByRole('link', { name: 'Invoice shows the wrong address' }).click()
      cy.wait(['@getTicket', '@getMessages'])

      cy.findByRole('heading', { name: /Invoice shows the wrong address/, level: 1 }).should(
        'be.visible',
      )
      cy.location('pathname').should('eq', '/tickets/1')
    })
  })
})
