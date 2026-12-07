import { expect, test } from '../support/test'

import { signInAs, users } from '../support/session'
import {
  delivered,
  inTransit,
  labelCreated,
  LIST_URL,
  mockShipment,
  mockShipments,
} from './shipments.mocks'

test.describe('Shipments', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, users.admin)
  })

  test.describe('List', () => {
    test('should show the newest shipments first with order, customer, carrier, status and date', async ({
      page,
    }) => {
      await mockShipments(page, [labelCreated, delivered], { url: LIST_URL })
      await page.goto('/shipments')

      const row = page.getByRole('row', { name: /DHL8800000/ })
      await expect(row).toContainText('ORD-1001')
      await expect(row).toContainText('Margaret Hamilton')
      await expect(row).toContainText('DHL')
      await expect(row).toContainText('Label created')
      await expect(row).toContainText('27 Jan 2026')
      await expect(page.getByRole('row', { name: /UPS8800913/ })).toContainText('Delivered')
      await expect(page.getByRole('link', { name: 'ORD-1003' })).toHaveAttribute(
        'href',
        '/orders/1003',
      )
      await expect(page.getByText('Showing 1–2 of 2 shipments')).toBeVisible()
    })

    test('should search on the server and keep the term in the URL', async ({ page }) => {
      await mockShipments(page, [labelCreated, delivered])
      await page.goto('/shipments')
      await expect(page.getByRole('row', { name: /DHL8800000/ })).toBeVisible()

      await mockShipments(page, [delivered], { url: `${LIST_URL}&q=UPS88` })
      await page.getByLabel('Search shipments').fill('UPS88')
      await page.getByRole('button', { name: 'Search' }).click()

      await expect(page.getByRole('row', { name: /DHL8800000/ })).toHaveCount(0)
      await expect(page.getByRole('row', { name: /UPS8800913/ })).toBeVisible()
      await expect(page).toHaveURL(/\/shipments\?search=UPS88/)
    })

    test('should filter by carrier and by status', async ({ page }) => {
      await mockShipments(page, [labelCreated, delivered, inTransit])
      await page.goto('/shipments')
      await expect(page.getByRole('row', { name: /DHL8800000/ })).toBeVisible()

      await mockShipments(page, [delivered, inTransit], { url: `${LIST_URL}&carrier=UPS` })
      await page.getByRole('combobox', { name: 'Filter by carrier' }).click()
      await page.getByRole('option', { name: 'UPS' }).click()
      await expect(page.getByRole('row', { name: /DHL8800000/ })).toHaveCount(0)
      await expect(page).toHaveURL(/\/shipments\?carrier=UPS/)

      await mockShipments(page, [delivered], { url: `${LIST_URL}&carrier=UPS&status=delivered` })
      await page.getByRole('combobox', { name: 'Filter by status' }).click()
      await page.getByRole('option', { name: 'Delivered' }).click()

      await expect(page.getByRole('row', { name: /SEU8801826/ })).toHaveCount(0)
      await expect(page.getByRole('row', { name: /UPS8800913/ })).toBeVisible()
      await expect(page).toHaveURL(/\/shipments\?carrier=UPS&status=delivered/)
    })

    test('should read the filters from the URL when the page is opened', async ({ page }) => {
      await mockShipments(page, [inTransit], {
        url: `${LIST_URL}&q=grace&carrier=SEUR&status=in_transit`,
      })
      await page.goto('/shipments?search=grace&carrier=SEUR&status=in_transit')

      await expect(page.getByRole('row', { name: /SEU8801826/ })).toBeVisible()
      await expect(page.getByLabel('Search shipments')).toHaveValue('grace')
      await expect(page.getByRole('combobox', { name: 'Filter by carrier' })).toContainText('SEUR')
      await expect(page.getByRole('combobox', { name: 'Filter by status' })).toContainText(
        'In transit',
      )
    })

    test('should move between pages', async ({ page }) => {
      await mockShipments(page, [labelCreated], { total: 21 })
      await page.goto('/shipments')

      await expect(page.getByText('Page 1 of 3')).toBeVisible()
      await mockShipments(page, [delivered], { url: '/api/shipments?_page=2&_limit=10', total: 21 })
      await page.getByRole('button', { name: 'Next' }).click()

      await expect(page.getByText('Showing 11–20 of 21 shipments')).toBeVisible()
      await expect(page.getByRole('row', { name: /UPS8800913/ })).toBeVisible()
      await expect(page).toHaveURL(/\/shipments\?page=2/)
    })

    test('should say there are no shipments and offer to clear the filters', async ({ page }) => {
      await mockShipments(page, [])
      await page.goto('/shipments?carrier=Correos')

      await expect(page.getByText('No shipments match your filters')).toBeVisible()

      await mockShipments(page, [], { url: LIST_URL })
      await page.getByRole('button', { name: 'Clear filters' }).click()

      await expect(page.getByText('No shipments yet')).toBeVisible()
      await expect(page.getByRole('button', { name: 'Clear filters' })).toHaveCount(0)
    })

    test('should show an error when the list fails and load it again on retry', async ({
      page,
    }) => {
      await mockShipments(page, [], { status: 500 })
      await page.goto('/shipments')

      await expect(page.getByRole('alert')).toContainText('Could not load shipments')

      await mockShipments(page, [labelCreated])
      await page.getByRole('button', { name: 'Retry' }).click()

      await expect(page.getByRole('row', { name: /DHL8800000/ })).toBeVisible()
      await expect(page.getByRole('alert')).toHaveCount(0)
    })

    test('should open a shipment from its tracking number', async ({ page }) => {
      await mockShipments(page, [labelCreated])
      await mockShipment(page, labelCreated)
      await page.goto('/shipments')

      await page.getByRole('link', { name: 'DHL8800000' }).click()

      await expect(page.getByRole('heading', { name: /DHL8800000/, level: 1 })).toBeVisible()
      await expect(page).toHaveURL(/\/shipments\/1/)
    })
  })
})
