import { expect, screenDom, screenDomGlobal, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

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
  beforeEach(async () => {
    twd.clearRequestMockRules()
    await signInAs(users.admin)
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  describe('List', () => {
    it('should show the newest tickets first with customer, priority, status, assignee and date', async () => {
      await mockTickets([urgentTicket, openTicket], { url: LIST_URL })
      await twd.visit('/tickets')
      await twd.waitForRequest('getTickets')

      const urgent = await screenDom.findByRole('row', { name: /Where is my order\?/ })
      twd.should(urgent, 'contain.text', 'Grace Hopper')
      twd.should(urgent, 'contain.text', 'Urgent')
      twd.should(urgent, 'contain.text', 'Pending')
      twd.should(urgent, 'contain.text', 'Sofia')
      twd.should(urgent, 'contain.text', '11 Nov 2026')
      const unassigned = await screenDom.findByRole('row', { name: /wrong address/ })
      twd.should(unassigned, 'contain.text', 'Unassigned')
      twd.should(unassigned, 'contain.text', 'Open')
      twd.should(await screenDom.findByText('Showing 1–2 of 2 tickets'), 'be.visible')
    })

    it('should search on the server and keep the term in the URL', async () => {
      await mockTickets([urgentTicket, openTicket])
      await twd.visit('/tickets')
      await twd.waitForRequest('getTickets')

      await mockTickets([openTicket], { url: `${LIST_URL}&q=invoice` })
      await userEvent.type(await screenDom.findByLabelText('Search tickets'), 'invoice')
      await userEvent.click(await screenDom.findByRole('button', { name: 'Search' }))
      await twd.waitForRequest('getTickets')

      await twd.waitFor(() => {
        expect(screenDom.queryByRole('row', { name: /Where is my order/ })).to.equal(null)
      })
      twd.should(await screenDom.findByRole('row', { name: /wrong address/ }), 'be.visible')
      await twd.url().should('contain.url', '/tickets?search=invoice')
    })

    it('should filter by status, priority and assignee', async () => {
      await mockTickets([urgentTicket, openTicket, closedTicket])
      await twd.visit('/tickets')
      await twd.waitForRequest('getTickets')

      await mockTickets([urgentTicket, openTicket], { url: `${LIST_URL}&status=pending` })
      await userEvent.click(await screenDom.findByRole('combobox', { name: 'Filter by status' }))
      await userEvent.click(await screenDomGlobal.findByRole('option', { name: 'Pending' }))
      await twd.waitForRequest('getTickets')

      await mockTickets([urgentTicket, openTicket], {
        url: `${LIST_URL}&status=pending&priority=urgent`,
      })
      await userEvent.click(await screenDom.findByRole('combobox', { name: 'Filter by priority' }))
      await userEvent.click(await screenDomGlobal.findByRole('option', { name: 'Urgent' }))
      await twd.waitForRequest('getTickets')

      await mockTickets([urgentTicket], {
        url: `${LIST_URL}&status=pending&priority=urgent&assignee=Sofia`,
      })
      await userEvent.click(await screenDom.findByRole('combobox', { name: 'Filter by assignee' }))
      await userEvent.click(await screenDomGlobal.findByRole('option', { name: 'Sofia' }))
      await twd.waitForRequest('getTickets')

      await twd.waitFor(() => {
        expect(screenDom.queryByRole('row', { name: /wrong address/ })).to.equal(null)
      })
      twd.should(await screenDom.findByRole('row', { name: /Where is my order/ }), 'be.visible')
      await twd
        .url()
        .should('contain.url', '/tickets?status=pending&priority=urgent&assignee=Sofia')
    })

    it('should read the filters from the URL when the page is opened', async () => {
      await mockTickets([closedTicket], {
        url: `${LIST_URL}&q=refund&status=closed&priority=low&assignee=Marco`,
      })
      await twd.visit('/tickets?search=refund&status=closed&priority=low&assignee=Marco')
      await twd.waitForRequest('getTickets')

      twd.should(await screenDom.findByRole('row', { name: /Refund/ }), 'be.visible')
      twd.should(await screenDom.findByLabelText('Search tickets'), 'have.value', 'refund')
      twd.should(
        await screenDom.findByRole('combobox', { name: 'Filter by status' }),
        'contain.text',
        'Closed',
      )
      twd.should(
        await screenDom.findByRole('combobox', { name: 'Filter by priority' }),
        'contain.text',
        'Low',
      )
      twd.should(
        await screenDom.findByRole('combobox', { name: 'Filter by assignee' }),
        'contain.text',
        'Marco',
      )
    })

    it('should move between pages', async () => {
      await mockTickets([openTicket], { total: 12 })
      await twd.visit('/tickets')
      await twd.waitForRequest('getTickets')

      await mockTickets([closedTicket], { url: '/api/tickets?_page=2&_limit=10', total: 12 })
      await userEvent.click(await screenDom.findByRole('button', { name: 'Next' }))
      await twd.waitForRequest('getTickets')

      twd.should(await screenDom.findByText('Showing 11–12 of 12 tickets'), 'be.visible')
      twd.should(await screenDom.findByRole('row', { name: /Refund/ }), 'be.visible')
      await twd.url().should('contain.url', '/tickets?page=2')
    })

    it('should say there are no tickets and offer to clear the filters', async () => {
      await mockTickets([])
      await twd.visit('/tickets?priority=urgent')
      await twd.waitForRequest('getTickets')

      twd.should(await screenDom.findByText('No tickets match your filters'), 'be.visible')

      await mockTickets([], { url: LIST_URL })
      await userEvent.click(await screenDom.findByRole('button', { name: 'Clear filters' }))
      await twd.waitForRequest('getTickets')

      twd.should(await screenDom.findByText('No tickets yet'), 'be.visible')
    })

    it('should show an error when the list fails and load it again on retry', async () => {
      await mockTickets([], { status: 500 })
      await twd.visit('/tickets')
      await twd.waitForRequest('getTickets')

      twd.should(await screenDom.findByRole('alert'), 'contain.text', 'Could not load tickets')

      await mockTickets([openTicket])
      await userEvent.click(await screenDom.findByRole('button', { name: 'Retry' }))
      await twd.waitForRequest('getTickets')

      twd.should(await screenDom.findByRole('row', { name: /wrong address/ }), 'be.visible')
      expect(screenDom.queryByRole('alert')).to.equal(null)
    })

    it('should open a ticket from its subject', async () => {
      await mockTickets([openTicket])
      await mockTicket(openTicket)
      await mockMessages(openTicket.id, [])
      await twd.visit('/tickets')
      await twd.waitForRequest('getTickets')

      await userEvent.click(
        await screenDom.findByRole('link', { name: 'Invoice shows the wrong address' }),
      )
      await twd.waitForRequests(['getTicket', 'getMessages'])

      twd.should(
        await screenDom.findByRole('heading', {
          name: /Invoice shows the wrong address/,
          level: 1,
        }),
        'be.visible',
      )
      await twd.url().should('contain.url', '/tickets/1')
    })
  })
})
