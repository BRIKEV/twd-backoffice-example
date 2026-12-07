import { expect, test } from '../support/test'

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

test.describe('Tickets', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, users.admin)
  })

  test.describe('List', () => {
    test('should show the newest tickets first with customer, priority, status, assignee and date', async ({
      page,
    }) => {
      await mockTickets(page, [urgentTicket, openTicket], { url: LIST_URL })
      await page.goto('/tickets')

      const urgent = page.getByRole('row', { name: /Where is my order\?/ })
      await expect(urgent).toContainText('Grace Hopper')
      await expect(urgent).toContainText('Urgent')
      await expect(urgent).toContainText('Pending')
      await expect(urgent).toContainText('Sofia')
      await expect(urgent).toContainText('11 Nov 2026')
      const unassigned = page.getByRole('row', { name: /wrong address/ })
      await expect(unassigned).toContainText('Unassigned')
      await expect(unassigned).toContainText('Open')
      await expect(page.getByText('Showing 1–2 of 2 tickets')).toBeVisible()
    })

    test('should search on the server and keep the term in the URL', async ({ page }) => {
      await mockTickets(page, [urgentTicket, openTicket])
      await page.goto('/tickets')
      await expect(page.getByRole('row', { name: /Where is my order/ })).toBeVisible()

      await mockTickets(page, [openTicket], { url: `${LIST_URL}&q=invoice` })
      await page.getByLabel('Search tickets').fill('invoice')
      await page.getByRole('button', { name: 'Search' }).click()

      await expect(page.getByRole('row', { name: /Where is my order/ })).toHaveCount(0)
      await expect(page.getByRole('row', { name: /wrong address/ })).toBeVisible()
      await expect(page).toHaveURL(/\/tickets\?search=invoice/)
    })

    test('should filter by status, priority and assignee', async ({ page }) => {
      await mockTickets(page, [urgentTicket, openTicket, closedTicket])
      await page.goto('/tickets')
      await expect(page.getByRole('row', { name: /Refund/ })).toBeVisible()

      await mockTickets(page, [urgentTicket, openTicket], { url: `${LIST_URL}&status=pending` })
      await page.getByRole('combobox', { name: 'Filter by status' }).click()
      await page.getByRole('option', { name: 'Pending' }).click()
      await expect(page.getByRole('row', { name: /Refund/ })).toHaveCount(0)

      await mockTickets(page, [urgentTicket, openTicket], {
        url: `${LIST_URL}&status=pending&priority=urgent`,
      })
      await page.getByRole('combobox', { name: 'Filter by priority' }).click()
      await page.getByRole('option', { name: 'Urgent' }).click()

      await mockTickets(page, [urgentTicket], {
        url: `${LIST_URL}&status=pending&priority=urgent&assignee=Sofia`,
      })
      await page.getByRole('combobox', { name: 'Filter by assignee' }).click()
      await page.getByRole('option', { name: 'Sofia' }).click()

      await expect(page.getByRole('row', { name: /wrong address/ })).toHaveCount(0)
      await expect(page.getByRole('row', { name: /Where is my order/ })).toBeVisible()
      await expect(page).toHaveURL(/\/tickets\?status=pending&priority=urgent&assignee=Sofia/)
    })

    test('should read the filters from the URL when the page is opened', async ({ page }) => {
      await mockTickets(page, [closedTicket], {
        url: `${LIST_URL}&q=refund&status=closed&priority=low&assignee=Marco`,
      })
      await page.goto('/tickets?search=refund&status=closed&priority=low&assignee=Marco')

      await expect(page.getByRole('row', { name: /Refund/ })).toBeVisible()
      await expect(page.getByLabel('Search tickets')).toHaveValue('refund')
      await expect(page.getByRole('combobox', { name: 'Filter by status' })).toContainText('Closed')
      await expect(page.getByRole('combobox', { name: 'Filter by priority' })).toContainText('Low')
      await expect(page.getByRole('combobox', { name: 'Filter by assignee' })).toContainText(
        'Marco',
      )
    })

    test('should move between pages', async ({ page }) => {
      await mockTickets(page, [openTicket], { total: 12 })
      await page.goto('/tickets')
      await expect(page.getByRole('row', { name: /wrong address/ })).toBeVisible()

      await mockTickets(page, [closedTicket], { url: '/api/tickets?_page=2&_limit=10', total: 12 })
      await page.getByRole('button', { name: 'Next' }).click()

      await expect(page.getByText('Showing 11–12 of 12 tickets')).toBeVisible()
      await expect(page.getByRole('row', { name: /Refund/ })).toBeVisible()
      await expect(page).toHaveURL(/\/tickets\?page=2/)
    })

    test('should say there are no tickets and offer to clear the filters', async ({ page }) => {
      await mockTickets(page, [])
      await page.goto('/tickets?priority=urgent')

      await expect(page.getByText('No tickets match your filters')).toBeVisible()

      await mockTickets(page, [], { url: LIST_URL })
      await page.getByRole('button', { name: 'Clear filters' }).click()

      await expect(page.getByText('No tickets yet')).toBeVisible()
    })

    test('should show an error when the list fails and load it again on retry', async ({
      page,
    }) => {
      await mockTickets(page, [], { status: 500 })
      await page.goto('/tickets')

      await expect(page.getByRole('alert')).toContainText('Could not load tickets')

      await mockTickets(page, [openTicket])
      await page.getByRole('button', { name: 'Retry' }).click()

      await expect(page.getByRole('row', { name: /wrong address/ })).toBeVisible()
      await expect(page.getByRole('alert')).toHaveCount(0)
    })

    test('should open a ticket from its subject', async ({ page }) => {
      await mockTickets(page, [openTicket])
      await mockTicket(page, openTicket)
      await mockMessages(page, openTicket.id, [])
      await page.goto('/tickets')

      await page.getByRole('link', { name: 'Invoice shows the wrong address' }).click()

      await expect(
        page.getByRole('heading', { name: /Invoice shows the wrong address/, level: 1 }),
      ).toBeVisible()
      await expect(page).toHaveURL(/\/tickets\/1/)
    })
  })
})
