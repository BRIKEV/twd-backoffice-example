import { type Page } from '@playwright/test'

import { expect, test } from '../support/test'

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

const column = (page: Page, name: string) => page.getByRole('region', { name })

const center = async (page: Page, name: string, locator = column(page, name)) => {
  const box = await locator.boundingBox()
  if (!box) throw new Error(`${name} is not on screen`)
  return { x: box.x + box.width / 2, y: box.y + box.height / 2 }
}

/** Presses the mouse on the card's handle, moves it over the column and lets go. */
const dragTo = async (page: Page, subject: string, columnName: string) => {
  const from = await center(page, subject, page.getByRole('button', { name: `Move "${subject}"` }))
  const to = await center(page, columnName)
  await page.mouse.move(from.x, from.y)
  await page.mouse.down()
  await page.mouse.move(from.x + 10, from.y, { steps: 2 })
  await page.mouse.move(to.x, to.y, { steps: 5 })
  await page.mouse.up()
}

/**
 * dnd-kit listens for the arrows only once the drag has started and the columns are measured, and
 * it attaches that listener in a `setTimeout` after the key that starts the drag. Playwright sends
 * keys back to back, so each key waits for the screen reader announcement of the previous one and
 * then lets the page run one macrotask (TWD's userEvent yields between keys by itself).
 */
const announced = async (page: Page, text: string) => {
  await expect(page.getByText(text)).toBeAttached()
  await page.evaluate(() => new Promise((resolve) => setTimeout(resolve, 0)))
}

const openBoard = async (page: Page) => {
  await mockTickets(page, [openTicket, urgentTicket, closedTicket], { url: BOARD_URL })
  await page.goto('/tickets/board')
  await expect(column(page, 'Open')).toContainText(openTicket.subject)
}

test.describe('Tickets', () => {
  test.describe('Board', () => {
    test.beforeEach(async ({ page }) => {
      await signInAs(page, users.admin)
    })

    test('should show each ticket in the column of its status', async ({ page }) => {
      await openBoard(page)

      await expect(column(page, 'Open')).toContainText(openTicket.subject)
      await expect(column(page, 'Pending')).toContainText(urgentTicket.subject)
      await expect(column(page, 'Closed')).toContainText(closedTicket.subject)
      await expect(column(page, 'Open')).not.toContainText(urgentTicket.subject)
    })

    test('should change the status of a ticket dragged to another column', async ({ page }) => {
      await openBoard(page)
      const updates = await mockUpdateTicket(page, openTicket, { status: 'pending' })

      await dragTo(page, openTicket.subject, 'Pending')
      await expect.poll(() => updates.length).toBe(1)

      expect(updates[0].postDataJSON()).toEqual({ status: 'pending' })
      await expect(column(page, 'Pending')).toContainText(openTicket.subject)
      await expect(column(page, 'Open')).not.toContainText(openTicket.subject)
      await expect(column(page, 'Open')).toContainText('No tickets')
    })

    test('should move a ticket with the keyboard', async ({ page }) => {
      await openBoard(page)
      const updates = await mockUpdateTicket(page, urgentTicket, { status: 'closed' })

      await page.getByRole('button', { name: `Move "${urgentTicket.subject}"` }).focus()
      await page.keyboard.press('Space')
      await announced(page, `"${urgentTicket.subject}" is over Pending.`)
      await page.keyboard.press('ArrowRight')
      await announced(page, `"${urgentTicket.subject}" is over Closed.`)
      await page.keyboard.press('Space')
      await expect.poll(() => updates.length).toBe(1)

      expect(updates[0].postDataJSON()).toEqual({ status: 'closed' })
      await expect(column(page, 'Closed')).toContainText(urgentTicket.subject)
    })

    test('should cancel a keyboard move with escape', async ({ page }) => {
      await openBoard(page)
      const updates = await mockUpdateTicket(page, openTicket, { status: 'pending' })

      await page.getByRole('button', { name: `Move "${openTicket.subject}"` }).focus()
      await page.keyboard.press('Space')
      await announced(page, `"${openTicket.subject}" is over Open.`)
      await page.keyboard.press('ArrowRight')
      await announced(page, `"${openTicket.subject}" is over Pending.`)
      await page.keyboard.press('Escape')

      await expect(page.getByText(`Moving "${openTicket.subject}" was cancelled.`)).toBeVisible()
      await expect(column(page, 'Open')).toContainText(openTicket.subject)
      expect(updates).toHaveLength(0)
    })

    test('should not send anything when a ticket is dropped in its own column', async ({
      page,
    }) => {
      await openBoard(page)
      const updates = await mockUpdateTicket(page, openTicket, { status: 'open' })

      await dragTo(page, openTicket.subject, 'Open')

      await expect(page.getByText(`"${openTicket.subject}" was dropped in Open.`)).toBeVisible()
      await expect(column(page, 'Open')).toContainText(openTicket.subject)
      expect(updates).toHaveLength(0)
    })

    test('should put the ticket back when its status cannot be changed', async ({ page }) => {
      await openBoard(page)
      const updates = await mockUpdateTicket(page, closedTicket, {}, 500)

      await dragTo(page, closedTicket.subject, 'Open')
      await expect.poll(() => updates.length).toBe(1)

      await expect(page.getByText(`Could not move "${closedTicket.subject}" to Open`)).toBeVisible()
      await expect(column(page, 'Closed')).toContainText(closedTicket.subject)
      await expect(column(page, 'Open')).not.toContainText(closedTicket.subject)
    })

    test('should open a ticket from its card', async ({ page }) => {
      await openBoard(page)
      await mockTicket(page, openTicket)
      const messages = await mockMessages(page, openTicket.id, conversation)

      await page.getByRole('link', { name: openTicket.subject }).click()

      await expect(page.getByRole('heading', { name: /wrong address/, level: 1 })).toBeVisible()
      await expect.poll(() => messages.length).toBeGreaterThan(0)
    })

    test('should switch between the list and the board', async ({ page }) => {
      await mockTickets(page, [openTicket], { url: LIST_URL })
      await page.goto('/tickets')

      await mockTickets(page, [openTicket, urgentTicket], { url: BOARD_URL })
      await page.getByRole('link', { name: 'Board view' }).click()
      await expect(column(page, 'Pending')).toContainText(urgentTicket.subject)

      await mockTickets(page, [openTicket], { url: LIST_URL })
      await page.getByRole('link', { name: 'List view' }).click()
      await expect(page.getByRole('row', { name: new RegExp(openTicket.subject) })).toBeVisible()
    })

    test('should say there are no tickets yet', async ({ page }) => {
      await mockTickets(page, [], { url: BOARD_URL })
      await page.goto('/tickets/board')

      await expect(page.getByText('No tickets yet')).toBeVisible()
    })

    test('should show an error when the tickets cannot be loaded and load them again', async ({
      page,
    }) => {
      await mockTickets(page, [], { url: BOARD_URL, status: 500 })
      await page.goto('/tickets/board')

      await expect(page.getByRole('alert')).toContainText('Could not load tickets')

      await mockTickets(page, [openTicket], { url: BOARD_URL })
      await page.getByRole('button', { name: 'Retry' }).click()

      await expect(column(page, 'Open')).toContainText(openTicket.subject)
    })
  })
})
