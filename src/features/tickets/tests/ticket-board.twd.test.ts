import { expect, screenDom, screenDomGlobal, twd, userEvent } from 'twd-js'
import { beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

import {
  BOARD_URL,
  conversation,
  LIST_URL,
  mockMessages,
  mockTicket,
  closedTicket,
  mockTickets,
  mockUpdateTicket,
  openTicket,
  urgentTicket,
} from './tickets.mocks'

const column = (name: string) => screenDom.findByRole('region', { name })

const center = (element: Element) => {
  const rect = element.getBoundingClientRect()
  return { clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2 }
}

/** Presses the mouse on the card's handle, moves it over the column and lets go. */
const dragTo = async (subject: string, columnName: string) => {
  const handle = await screenDom.findByRole('button', { name: `Move "${subject}"` })
  const target = await column(columnName)
  const from = center(handle)
  const to = center(target)
  await userEvent.pointer([
    { keys: '[MouseLeft>]', target: handle, coords: from },
    { target: handle, coords: { clientX: from.clientX + 10, clientY: from.clientY } },
    { target, coords: to },
    { keys: '[/MouseLeft]', target, coords: to },
  ])
}

const openBoard = async () => {
  await mockTickets([openTicket, urgentTicket, closedTicket], { url: BOARD_URL })
  await twd.visit('/tickets/board')
  await screenDom.findByRole('region', { name: 'Open' })
}

describe('Tickets', () => {
  describe('Board', () => {
    beforeEach(async () => {
      twd.clearRequestMockRules()
      await signInAs(users.admin)
    })

    it('should show each ticket in the column of its status', async () => {
      await openBoard()

      twd.should(await column('Open'), 'contain.text', openTicket.subject)
      twd.should(await column('Pending'), 'contain.text', urgentTicket.subject)
      twd.should(await column('Closed'), 'contain.text', closedTicket.subject)
      twd.should(await column('Open'), 'not.contain.text', urgentTicket.subject)
    })

    it('should change the status of a ticket dragged to another column', async () => {
      await openBoard()
      await mockUpdateTicket(openTicket, { status: 'pending' })

      await dragTo(openTicket.subject, 'Pending')
      const update = await twd.waitForRequest('updateTicket')

      expect(update.request).to.deep.equal({ status: 'pending' })
      twd.should(await column('Pending'), 'contain.text', openTicket.subject)
      twd.should(await column('Open'), 'not.contain.text', openTicket.subject)
      twd.should(await column('Open'), 'contain.text', 'No tickets')
    })

    it('should move a ticket with the keyboard', async () => {
      await openBoard()
      await mockUpdateTicket(urgentTicket, { status: 'closed' })

      ;(await screenDom.findByRole('button', { name: `Move "${urgentTicket.subject}"` })).focus()
      await userEvent.keyboard('[Space]')
      await userEvent.keyboard('[ArrowRight]')
      await userEvent.keyboard('[Space]')
      const update = await twd.waitForRequest('updateTicket')

      expect(update.request).to.deep.equal({ status: 'closed' })
      twd.should(await column('Closed'), 'contain.text', urgentTicket.subject)
    })

    it('should cancel a keyboard move with escape', async () => {
      await openBoard()
      await mockUpdateTicket(openTicket, { status: 'pending' })

      ;(await screenDom.findByRole('button', { name: `Move "${openTicket.subject}"` })).focus()
      await userEvent.keyboard('[Space]')
      await userEvent.keyboard('[ArrowRight]')
      await userEvent.keyboard('[Escape]')

      twd.should(
        await screenDom.findByText(`Moving "${openTicket.subject}" was cancelled.`),
        'be.visible',
      )
      twd.should(await column('Open'), 'contain.text', openTicket.subject)
      expect(twd.getRequestCount('updateTicket')).to.equal(0)
    })

    it('should not send anything when a ticket is dropped in its own column', async () => {
      await openBoard()
      await mockUpdateTicket(openTicket, { status: 'open' })

      await dragTo(openTicket.subject, 'Open')

      twd.should(
        await screenDom.findByText(`"${openTicket.subject}" was dropped in Open.`),
        'be.visible',
      )
      twd.should(await column('Open'), 'contain.text', openTicket.subject)
      expect(twd.getRequestCount('updateTicket')).to.equal(0)
    })

    it('should put the ticket back when its status cannot be changed', async () => {
      await openBoard()
      await mockUpdateTicket(closedTicket, {}, 500)

      await dragTo(closedTicket.subject, 'Open')
      await twd.waitForRequest('updateTicket')

      twd.should(
        await screenDomGlobal.findByText(`Could not move "${closedTicket.subject}" to Open`),
        'be.visible',
      )
      twd.should(await column('Closed'), 'contain.text', closedTicket.subject)
      twd.should(await column('Open'), 'not.contain.text', closedTicket.subject)
    })

    it('should open a ticket from its card', async () => {
      await openBoard()
      await mockTicket(openTicket)
      await mockMessages(openTicket.id, conversation)

      await userEvent.click(await screenDom.findByRole('link', { name: openTicket.subject }))

      twd.should(
        await screenDom.findByRole('heading', { name: /wrong address/, level: 1 }),
        'be.visible',
      )
      await twd.waitForRequest('getMessages')
    })

    it('should switch between the list and the board', async () => {
      await mockTickets([openTicket], { url: LIST_URL })
      await twd.visit('/tickets')

      await mockTickets([openTicket, urgentTicket], { url: BOARD_URL })
      await userEvent.click(await screenDom.findByRole('link', { name: 'Board view' }))
      twd.should(await column('Pending'), 'contain.text', urgentTicket.subject)

      await mockTickets([openTicket], { url: LIST_URL })
      await userEvent.click(await screenDom.findByRole('link', { name: 'List view' }))
      twd.should(
        await screenDom.findByRole('row', { name: new RegExp(openTicket.subject) }),
        'be.visible',
      )
    })

    it('should say there are no tickets yet', async () => {
      await mockTickets([], { url: BOARD_URL })
      await twd.visit('/tickets/board')

      twd.should(await screenDom.findByText('No tickets yet'), 'be.visible')
    })

    it('should show an error when the tickets cannot be loaded and load them again', async () => {
      await mockTickets([], { url: BOARD_URL, status: 500 })
      await twd.visit('/tickets/board')

      twd.should(await screenDom.findByRole('alert'), 'contain.text', 'Could not load tickets')

      await mockTickets([openTicket], { url: BOARD_URL })
      await userEvent.click(await screenDom.findByRole('button', { name: 'Retry' }))

      twd.should(await column('Open'), 'contain.text', openTicket.subject)
    })
  })
})
