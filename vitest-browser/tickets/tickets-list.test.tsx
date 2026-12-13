import { screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import { currentUrl, renderApp } from '../support/render'
import { signInAs, users } from '../support/session'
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
    await signInAs(users.admin)
  })

  describe('List', () => {
    it('should show the newest tickets first with customer, priority, status, assignee and date', async () => {
      mockTickets([urgentTicket, openTicket], { url: LIST_URL })
      renderApp('/tickets')

      const urgent = await screen.findByRole('row', { name: /Where is my order\?/ })
      expect(urgent).toHaveTextContent('Grace Hopper')
      expect(urgent).toHaveTextContent('Urgent')
      expect(urgent).toHaveTextContent('Pending')
      expect(urgent).toHaveTextContent('Sofia')
      expect(urgent).toHaveTextContent('11 Nov 2026')
      const unassigned = screen.getByRole('row', { name: /wrong address/ })
      expect(unassigned).toHaveTextContent('Unassigned')
      expect(unassigned).toHaveTextContent('Open')
      expect(screen.getByText('Showing 1–2 of 2 tickets')).toBeVisible()
    })

    it('should search on the server and keep the term in the URL', async () => {
      mockTickets([urgentTicket, openTicket])
      const { router, user } = renderApp('/tickets')
      await waitFor(() =>
        expect(screen.getByRole('row', { name: /Where is my order/ })).toBeVisible(),
      )

      mockTickets([openTicket], { url: `${LIST_URL}&q=invoice` })
      await user.type(screen.getByLabelText('Search tickets'), 'invoice')
      await user.click(screen.getByRole('button', { name: 'Search' }))

      await waitFor(() =>
        expect(screen.queryByRole('row', { name: /Where is my order/ })).toBeNull(),
      )
      expect(screen.getByRole('row', { name: /wrong address/ })).toBeVisible()
      expect(currentUrl(router)).toBe('/tickets?search=invoice')
    })

    it('should filter by status, priority and assignee', async () => {
      mockTickets([urgentTicket, openTicket, closedTicket])
      const { router, user } = renderApp('/tickets')
      await waitFor(() => expect(screen.getByRole('row', { name: /Refund/ })).toBeVisible())

      const byStatus = mockTickets([urgentTicket, openTicket], {
        url: `${LIST_URL}&status=pending`,
      })
      await user.click(screen.getByRole('combobox', { name: 'Filter by status' }))
      await user.click(await screen.findByRole('option', { name: 'Pending' }))
      await waitFor(() => expect(byStatus).not.toHaveLength(0))

      const byPriority = mockTickets([urgentTicket, openTicket], {
        url: `${LIST_URL}&status=pending&priority=urgent`,
      })
      await user.click(screen.getByRole('combobox', { name: 'Filter by priority' }))
      await user.click(await screen.findByRole('option', { name: 'Urgent' }))
      await waitFor(() => expect(byPriority).not.toHaveLength(0))

      mockTickets([urgentTicket], {
        url: `${LIST_URL}&status=pending&priority=urgent&assignee=Sofia`,
      })
      await user.click(screen.getByRole('combobox', { name: 'Filter by assignee' }))
      await user.click(await screen.findByRole('option', { name: 'Sofia' }))

      await waitFor(() => expect(screen.queryByRole('row', { name: /wrong address/ })).toBeNull())
      expect(screen.getByRole('row', { name: /Where is my order/ })).toBeVisible()
      expect(currentUrl(router)).toBe('/tickets?status=pending&priority=urgent&assignee=Sofia')
    })

    it('should read the filters from the URL when the page is opened', async () => {
      mockTickets([closedTicket], {
        url: `${LIST_URL}&q=refund&status=closed&priority=low&assignee=Marco`,
      })
      renderApp('/tickets?search=refund&status=closed&priority=low&assignee=Marco')

      await waitFor(() => expect(screen.getByRole('row', { name: /Refund/ })).toBeVisible())
      expect(screen.getByLabelText('Search tickets')).toHaveValue('refund')
      expect(screen.getByRole('combobox', { name: 'Filter by status' })).toHaveTextContent('Closed')
      expect(screen.getByRole('combobox', { name: 'Filter by priority' })).toHaveTextContent('Low')
      expect(screen.getByRole('combobox', { name: 'Filter by assignee' })).toHaveTextContent(
        'Marco',
      )
    })

    it('should move between pages', async () => {
      mockTickets([openTicket], { total: 12 })
      const { router, user } = renderApp('/tickets')

      mockTickets([closedTicket], { url: '/api/tickets?_page=2&_limit=10', total: 12 })
      await user.click(await screen.findByRole('button', { name: 'Next' }))

      await waitFor(() => expect(screen.getByText('Showing 11–12 of 12 tickets')).toBeVisible())
      await waitFor(() => expect(screen.getByRole('row', { name: /Refund/ })).toBeVisible())
      expect(currentUrl(router)).toBe('/tickets?page=2')
    })

    it('should say there are no tickets and offer to clear the filters', async () => {
      mockTickets([])
      const { user } = renderApp('/tickets?priority=urgent')

      await waitFor(() => expect(screen.getByText('No tickets match your filters')).toBeVisible())

      mockTickets([], { url: LIST_URL })
      await user.click(screen.getByRole('button', { name: 'Clear filters' }))

      await waitFor(() => expect(screen.getByText('No tickets yet')).toBeVisible())
    })

    it('should show an error when the list fails and load it again on retry', async () => {
      mockTickets([], { status: 500 })
      const { user } = renderApp('/tickets')

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not load tickets')

      mockTickets([openTicket])
      await user.click(screen.getByRole('button', { name: 'Retry' }))

      await waitFor(() => expect(screen.getByRole('row', { name: /wrong address/ })).toBeVisible())
      expect(screen.queryByRole('alert')).toBeNull()
    })

    it('should open a ticket from its subject', async () => {
      mockTickets([openTicket])
      mockTicket(openTicket)
      mockMessages(openTicket.id, [])
      const { router, user } = renderApp('/tickets')

      await user.click(await screen.findByRole('link', { name: 'Invoice shows the wrong address' }))

      await waitFor(() =>
        expect(
          screen.getByRole('heading', { name: /Invoice shows the wrong address/, level: 1 }),
        ).toBeVisible(),
      )
      expect(currentUrl(router)).toBe('/tickets/1')
    })
  })
})
