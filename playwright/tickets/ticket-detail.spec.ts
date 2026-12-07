import { type Page } from '@playwright/test'

import { expect, test } from '../support/test'

import type { Ticket, TicketMessage } from '../../src/features/tickets/types'
import { mockApi } from '../support/api'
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

const openDetail = async (page: Page, ticket: Ticket, messages: TicketMessage[] = conversation) => {
  await mockTicket(page, ticket)
  await mockMessages(page, ticket.id, messages)
  await page.goto(`/tickets/${ticket.id}`)
  await expect(page.getByRole('heading', { name: ticket.subject, level: 1 })).toBeVisible()
}

const reply: TicketMessage = {
  id: 3,
  ticketId: 1,
  author: 'You',
  fromCustomer: false,
  body: 'We fixed the address, a new invoice is on its way.',
  createdAt: '2026-11-12T08:00:00.000Z',
}

const mockReply = (page: Page, ticketId: number, status = 201) =>
  mockApi(page, {
    method: 'POST',
    url: `/api/tickets/${ticketId}/messages`,
    response: status === 201 ? { ...reply, ticketId } : { message: 'boom' },
    status,
  })

test.describe('Tickets', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, users.admin)
  })

  test.describe('Detail', () => {
    test('should show the ticket and the conversation with customer and agent messages apart', async ({
      page,
    }) => {
      await openDetail(page, openTicket)

      const heading = page.getByRole('heading', { name: /wrong address/, level: 1 })
      await expect(heading).toContainText('Open')
      await expect(page.getByText(/^Ada Lovelace · 10 Nov 2026/)).toBeVisible()
      await expect(page.getByText('Medium')).toBeVisible()

      const messages = page.getByRole('list', { name: 'Conversation' }).locator('li')
      await expect(messages).toHaveCount(2)
      const customer = page.getByRole('listitem', { name: 'Customer message from Ada Lovelace' })
      await expect(customer).toContainText('Can you help me?')
      await expect(customer).toContainText('Customer · Ada Lovelace · 10 Nov 2026')
      const agent = page.getByRole('listitem', { name: 'Agent message from Sofia' })
      await expect(agent).toContainText('we are looking into it')
      await expect(messages.first()).toHaveAccessibleName('Customer message from Ada Lovelace')
    })

    test('should send a reply and move an open ticket to pending', async ({ page }) => {
      await openDetail(page, openTicket)
      const sent = await mockReply(page, 1)
      const updates = await mockUpdateTicket(page, openTicket, { status: 'pending' })

      const send = page.getByRole('button', { name: 'Send reply' })
      await expect(send).toBeDisabled()
      await page.getByLabel('Reply').fill(`  ${reply.body}  `)
      await send.click()

      await expect.poll(() => sent.length).toBe(1)
      expect(sent[0].postDataJSON()).toMatchObject({
        author: 'You',
        fromCustomer: false,
        body: reply.body,
      })
      expect(typeof sent[0].postDataJSON().createdAt).toBe('string')
      await expect.poll(() => updates.length).toBe(1)
      expect(updates[0].postDataJSON()).toEqual({ status: 'pending' })

      await expect(page.getByText('Reply sent')).toBeVisible()
      const agent = page.getByRole('listitem', { name: 'Agent message from You' })
      await expect(agent).toContainText(reply.body)
      await expect(page.getByLabel('Reply')).toHaveValue('')
      const heading = page.getByRole('heading', { name: /wrong address/, level: 1 })
      await expect(heading).toContainText('Pending')
    })

    test('should keep a pending ticket pending when replying', async ({ page }) => {
      await openDetail(page, urgentTicket, [])
      const sent = await mockReply(page, 2)
      const updates = await mockUpdateTicket(page, urgentTicket, {})

      await expect(page.getByText('No messages yet.')).toBeVisible()
      await page.getByLabel('Reply').fill('On its way.')
      await page.getByRole('button', { name: 'Send reply' }).click()
      await expect.poll(() => sent.length).toBe(1)

      await expect(page.getByRole('list', { name: 'Conversation' })).toBeVisible()
      expect(updates).toHaveLength(0)
    })

    test('should keep the text when the reply cannot be sent', async ({ page }) => {
      await openDetail(page, openTicket)
      const sent = await mockReply(page, 1, 500)
      const updates = await mockUpdateTicket(page, openTicket, { status: 'pending' })

      await page.getByLabel('Reply').fill('Call me back')
      await page.getByRole('button', { name: 'Send reply' }).click()
      await expect.poll(() => sent.length).toBe(1)

      await expect(page.getByText('Could not send the reply. Try again.')).toBeVisible()
      await expect(page.getByLabel('Reply')).toHaveValue('Call me back')
      expect(updates).toHaveLength(0)
    })

    test('should assign the ticket and unassign it again', async ({ page }) => {
      await openDetail(page, openTicket)
      const assigned = await mockUpdateTicket(page, openTicket, { assignee: 'Marco' })

      const assignee = page.getByRole('combobox', { name: 'Assignee' })
      await expect(assignee).toContainText('Unassigned')
      await assignee.click()
      await page.getByRole('option', { name: 'Marco' }).click()
      await expect.poll(() => assigned.length).toBe(1)

      expect(assigned[0].postDataJSON()).toEqual({ assignee: 'Marco' })
      await expect(page.getByText('Assigned to Marco')).toBeVisible()
      await expect(assignee).toContainText('Marco')

      const unassigned = await mockUpdateTicket(page, openTicket, { assignee: null })
      await assignee.click()
      await page.getByRole('option', { name: 'Unassigned' }).click()
      await expect.poll(() => unassigned.length).toBe(1)

      expect(unassigned[0].postDataJSON()).toEqual({ assignee: null })
      await expect(page.getByText('Ticket unassigned')).toBeVisible()
    })

    test('should close a ticket and stop replies until it is reopened', async ({ page }) => {
      await openDetail(page, openTicket)
      const closed = await mockUpdateTicket(page, openTicket, { status: 'closed' })

      await page.getByRole('button', { name: 'Close ticket' }).click()
      await expect.poll(() => closed.length).toBe(1)

      expect(closed[0].postDataJSON()).toEqual({ status: 'closed' })
      await expect(page.getByText('Ticket closed')).toBeVisible()
      await expect(page.getByLabel('Reply')).toBeDisabled()
      await expect(page.getByText('Reopen the ticket to reply.')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Send reply' })).toBeDisabled()
    })

    test('should reopen a closed ticket and allow replies again', async ({ page }) => {
      await openDetail(page, closedTicket, [])
      const reopened = await mockUpdateTicket(page, closedTicket, { status: 'open' })

      await expect(page.getByLabel('Reply')).toBeDisabled()
      await page.getByRole('button', { name: 'Reopen ticket' }).click()
      await expect.poll(() => reopened.length).toBe(1)

      expect(reopened[0].postDataJSON()).toEqual({ status: 'open' })
      await expect(page.getByText('Ticket reopened')).toBeVisible()
      await expect(page.getByLabel('Reply')).toBeEnabled()
      await expect(page.getByRole('button', { name: 'Close ticket' })).toBeVisible()
    })

    test('should tell the user when the ticket cannot be updated', async ({ page }) => {
      await openDetail(page, openTicket)
      const updates = await mockUpdateTicket(page, openTicket, {}, 500)

      await page.getByRole('button', { name: 'Close ticket' }).click()
      await expect.poll(() => updates.length).toBe(1)

      await expect(page.getByText('Could not update the ticket')).toBeVisible()
      const heading = page.getByRole('heading', { name: /wrong address/, level: 1 })
      await expect(heading).toContainText('Open')
    })

    test('should say the ticket does not exist when the server answers 404', async ({ page }) => {
      await mockTicket(page, openTicket, 404)
      await mockMessages(page, openTicket.id, [])
      await page.goto('/tickets/1')

      await expect(page.getByRole('heading', { name: 'Ticket not found' })).toBeVisible()
      await expect(page.getByRole('link', { name: 'Back to tickets' })).toBeVisible()
    })
  })
})
