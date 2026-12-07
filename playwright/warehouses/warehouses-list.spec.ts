import { expect, test } from '../support/test'

import { signInAs, users } from '../support/session'
import {
  allStock,
  barcelona,
  lisbon,
  madrid,
  madridStock,
  mockAllStock,
  mockStock,
  mockWarehouse,
  mockWarehouses,
} from './warehouses.mocks'

test.describe('Warehouses', () => {
  test.beforeEach(async ({ page }) => {
    await signInAs(page, users.admin)
  })

  test.describe('List', () => {
    test('should show a card per warehouse with its location and how full it is', async ({
      page,
    }) => {
      const warehouses = await mockWarehouses(page, [barcelona, lisbon, madrid])
      const stock = await mockAllStock(page, allStock)
      await page.goto('/warehouses')

      const card = page.getByRole('article', { name: 'Madrid Central' })
      await expect(card).toContainText('MAD-1 · Madrid, Spain')
      await expect(card).toContainText('1,234 of 5,000 units')
      const usage = page.getByRole('progressbar', { name: 'Madrid Central capacity' })
      await expect(usage).toHaveAttribute('aria-valuenow', '25')
      await expect(usage).toHaveAttribute('aria-valuetext', '1,234 of 5,000 units')

      await expect(page.getByRole('article', { name: 'Barcelona Port' })).toContainText(
        '300 of 3,000 units',
      )
      await expect(page.getByRole('article', { name: 'Lisbon Hub' })).toContainText(
        '0 of 2,000 units',
      )
      // The usage of every card comes from the same two requests.
      expect(warehouses).toHaveLength(1)
      expect(stock).toHaveLength(1)
    })

    test('should say there are no warehouses yet when the list is empty', async ({ page }) => {
      await mockWarehouses(page, [])
      await mockAllStock(page, [])
      await page.goto('/warehouses')

      await expect(page.getByText('No warehouses yet')).toBeVisible()
    })

    test('should show an error when the warehouses fail and load them again on retry', async ({
      page,
    }) => {
      await mockWarehouses(page, [], 500)
      await mockAllStock(page, allStock)
      await page.goto('/warehouses')

      await expect(page.getByRole('alert')).toContainText('Could not load warehouses')

      await mockWarehouses(page, [madrid])
      await mockAllStock(page, allStock)
      await page.getByRole('button', { name: 'Retry' }).click()

      await expect(page.getByRole('article', { name: 'Madrid Central' })).toBeVisible()
      await expect(page.getByRole('alert')).toHaveCount(0)
    })

    test('should open a warehouse from its name', async ({ page }) => {
      // The newest matching route wins and `/api/stock` also matches `/api/stock?warehouseId=1…`,
      // so the detail's stock goes last.
      await mockWarehouses(page, [madrid])
      await mockAllStock(page, allStock)
      await mockWarehouse(page, madrid)
      await mockStock(page, madridStock)
      await page.goto('/warehouses')

      await page.getByRole('link', { name: 'Madrid Central' }).click()

      await expect(page.getByRole('heading', { name: 'Madrid Central', level: 1 })).toBeVisible()
      await expect(page).toHaveURL(/\/warehouses\/1/)
    })
  })
})
