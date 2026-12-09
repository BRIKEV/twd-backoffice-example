import { screen, waitFor } from '@testing-library/react'
import type { UserEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import { renderApp } from '../support/render'
import { signInAs, users } from '../support/session'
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

const column = (name: string) => screen.findByRole('region', { name })

const center = (element: Element) => {
  const rect = element.getBoundingClientRect()
  return { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 }
}

/** Presses the mouse on the card's handle, moves it over the column and lets go. */
const dragTo = async (user: UserEvent, subject: string, columnName: string) => {
  const handle = screen.getByRole('button', { name: `Move "${subject}"` })
  const target = await column(columnName)
  const from = center(handle)
  const to = center(target)
  await user.pointer([
    { keys: '[MouseLeft>]', target: handle, coords: from },
    { target: handle, coords: { clientX: from.clientX + 10, clientY: from.clientY } },
    { target, coords: to },
    { keys: '[/MouseLeft]', target, coords: to },
  ])
}

const openBoard = async () => {
  mockTickets([openTicket, urgentTicket, closedTicket], { url: BOARD_URL })
  const view = renderApp('/tickets/board')
  expect(await column('Open')).toHaveTextContent(openTicket.subject)
  return view
}

describe('Tickets', () => {
  describe('Board', () => {
    beforeEach(async () => {
      await signInAs(users.admin)
    })

    it('should show each ticket in the column of its status', async () => {
      await openBoard()

      expect(await column('Open')).toHaveTextContent(openTicket.subject)
      expect(await column('Pending')).toHaveTextContent(urgentTicket.subject)
      expect(await column('Closed')).toHaveTextContent(closedTicket.subject)
      expect(await column('Open')).not.toHaveTextContent(urgentTicket.subject)
    })

    // Not portable to jsdom: jsdom has no layout, so every column and card measures 0 × 0 at
    // (0, 0). The pointer sensor does start the drag ("Picked up …"), but dnd-kit's
    // rectIntersection finds no column with a positive overlap, so the card is "dropped outside
    // the board" and no column is ever `over`.
    it.skip('should change the status of a ticket dragged to another column', async () => {
      const { user } = await openBoard()
      const updates = mockUpdateTicket(openTicket, { status: 'pending' })

      await dragTo(user, openTicket.subject, 'Pending')

      await waitFor(() => expect(updates).toHaveLength(1))
      expect(updates[0]!.body).toEqual({ status: 'pending' })
      expect(await column('Pending')).toHaveTextContent(openTicket.subject)
      expect(await column('Open')).not.toHaveTextContent(openTicket.subject)
      expect(await column('Open')).toHaveTextContent('No tickets')
    })

    // Not portable to jsdom: the keyboard sensor does start the drag, but the arrows move the card
    // by the distance between the measured columns, which is 0 with every rect 0 × 0 at (0, 0),
    // and dnd-kit's rectIntersection finds no column with a positive overlap, so space drops the
    // card "outside the board".
    it.skip('should move a ticket with the keyboard', async () => {
      const { user } = await openBoard()
      const updates = mockUpdateTicket(urgentTicket, { status: 'closed' })

      screen.getByRole('button', { name: `Move "${urgentTicket.subject}"` }).focus()
      await user.keyboard('[Space]')
      await user.keyboard('[ArrowRight]')
      await user.keyboard('[Space]')

      await waitFor(() => expect(updates).toHaveLength(1))
      expect(updates[0]!.body).toEqual({ status: 'closed' })
      expect(await column('Closed')).toHaveTextContent(urgentTicket.subject)
    })

    it('should cancel a keyboard move with escape', async () => {
      const { user } = await openBoard()
      const updates = mockUpdateTicket(openTicket, { status: 'pending' })

      screen.getByRole('button', { name: `Move "${openTicket.subject}"` }).focus()
      await user.keyboard('[Space]')
      await user.keyboard('[ArrowRight]')
      await user.keyboard('[Escape]')

      expect(await screen.findByText(`Moving "${openTicket.subject}" was cancelled.`)).toBeVisible()
      expect(await column('Open')).toHaveTextContent(openTicket.subject)
      expect(updates).toHaveLength(0)
    })

    // Not portable to jsdom: jsdom has no layout, so every column and card measures 0 × 0 at
    // (0, 0). The pointer sensor does start the drag ("Picked up …"), but dnd-kit's
    // rectIntersection finds no column with a positive overlap, so the card is "dropped outside
    // the board" and no column is ever `over`.
    it.skip('should not send anything when a ticket is dropped in its own column', async () => {
      const { user } = await openBoard()
      const updates = mockUpdateTicket(openTicket, { status: 'open' })

      await dragTo(user, openTicket.subject, 'Open')

      expect(await screen.findByText(`"${openTicket.subject}" was dropped in Open.`)).toBeVisible()
      expect(await column('Open')).toHaveTextContent(openTicket.subject)
      expect(updates).toHaveLength(0)
    })

    // Not portable to jsdom: jsdom has no layout, so every column and card measures 0 × 0 at
    // (0, 0). The pointer sensor does start the drag ("Picked up …"), but dnd-kit's
    // rectIntersection finds no column with a positive overlap, so the card is "dropped outside
    // the board" and no column is ever `over`.
    it.skip('should put the ticket back when its status cannot be changed', async () => {
      const { user } = await openBoard()
      const updates = mockUpdateTicket(closedTicket, {}, 500)

      await dragTo(user, closedTicket.subject, 'Open')

      expect(
        await screen.findByText(`Could not move "${closedTicket.subject}" to Open`),
      ).toBeVisible()
      expect(updates).toHaveLength(1)
      expect(await column('Closed')).toHaveTextContent(closedTicket.subject)
      expect(await column('Open')).not.toHaveTextContent(closedTicket.subject)
    })

    it('should open a ticket from its card', async () => {
      const { user } = await openBoard()
      mockTicket(openTicket)
      const messages = mockMessages(openTicket.id, conversation)

      await user.click(screen.getByRole('link', { name: openTicket.subject }))

      expect(await screen.findByRole('heading', { name: /wrong address/, level: 1 })).toBeVisible()
      await waitFor(() => expect(messages).not.toHaveLength(0))
    })

    it('should switch between the list and the board', async () => {
      mockTickets([openTicket], { url: LIST_URL })
      const { user } = renderApp('/tickets')

      mockTickets([openTicket, urgentTicket], { url: BOARD_URL })
      await user.click(await screen.findByRole('link', { name: 'Board view' }))
      expect(await column('Pending')).toHaveTextContent(urgentTicket.subject)

      mockTickets([openTicket], { url: LIST_URL })
      await user.click(screen.getByRole('link', { name: 'List view' }))
      expect(await screen.findByRole('row', { name: new RegExp(openTicket.subject) })).toBeVisible()
    })

    it('should say there are no tickets yet', async () => {
      mockTickets([], { url: BOARD_URL })
      renderApp('/tickets/board')

      expect(await screen.findByText('No tickets yet')).toBeVisible()
    })

    it('should show an error when the tickets cannot be loaded and load them again', async () => {
      mockTickets([], { url: BOARD_URL, status: 500 })
      const { user } = renderApp('/tickets/board')

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not load tickets')

      mockTickets([openTicket], { url: BOARD_URL })
      await user.click(screen.getByRole('button', { name: 'Retry' }))

      expect(await column('Open')).toHaveTextContent(openTicket.subject)
    })
  })
})
