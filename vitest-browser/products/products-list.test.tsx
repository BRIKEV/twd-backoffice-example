import { screen, waitFor } from '@testing-library/react'
import { beforeEach, describe, expect, it } from 'vite-plus/test'

import { currentUrl, renderApp } from '../support/render'
import { signInAs, users } from '../support/session'
import { chair, desk, LIST_URL, mockProducts, webcam } from './products.mocks'

describe('Products', () => {
  beforeEach(async () => {
    await signInAs(users.admin)
  })

  describe('List', () => {
    it('should show each product with its category, price, stock level and status', async () => {
      mockProducts([chair, desk, webcam], { url: LIST_URL })
      renderApp('/products')

      const deskRow = await screen.findByRole('row', { name: /Standing desk/ })
      expect(deskRow).toHaveTextContent('SKU-100')
      expect(deskRow).toHaveTextContent('Furniture')
      expect(deskRow).toHaveTextContent('€489.00')
      expect(deskRow).toHaveTextContent('42')
      expect(deskRow).toHaveTextContent('In stock')
      expect(deskRow).toHaveTextContent('Active')
      expect(screen.getByRole('row', { name: /Ergonomic chair/ })).toHaveTextContent('Low stock')
      const webcamRow = screen.getByRole('row', { name: /Webcam 4K/ })
      expect(webcamRow).toHaveTextContent('Out of stock')
      expect(webcamRow).toHaveTextContent('Archived')
      await waitFor(() => expect(screen.getByText('Showing 1–3 of 3 products')).toBeVisible())
    })

    it('should search on the server and keep the term in the URL', async () => {
      mockProducts([chair, desk])
      const { router, user } = renderApp('/products')
      await waitFor(() =>
        expect(screen.getByRole('row', { name: /Ergonomic chair/ })).toBeVisible(),
      )

      mockProducts([desk], { url: `${LIST_URL}&q=desk` })
      await user.type(screen.getByLabelText('Search products'), 'desk')
      await user.click(screen.getByRole('button', { name: 'Search' }))

      await waitFor(() => expect(screen.queryByRole('row', { name: /Ergonomic chair/ })).toBeNull())
      expect(screen.getByRole('row', { name: /Standing desk/ })).toBeVisible()
      expect(currentUrl(router)).toBe('/products?search=desk')
    })

    it('should filter by category', async () => {
      mockProducts([chair, webcam])
      const { router, user } = renderApp('/products')
      await waitFor(() =>
        expect(screen.getByRole('row', { name: /Ergonomic chair/ })).toBeVisible(),
      )

      mockProducts([webcam], { url: `${LIST_URL}&category=electronics` })
      await user.click(screen.getByRole('combobox', { name: 'Filter by category' }))
      await user.click(await screen.findByRole('option', { name: 'Electronics' }))

      await waitFor(() => expect(screen.queryByRole('row', { name: /Ergonomic chair/ })).toBeNull())
      expect(screen.getByRole('row', { name: /Webcam 4K/ })).toBeVisible()
      expect(currentUrl(router)).toBe('/products?category=electronics')
    })

    it('should ask for products with fewer than ten units when showing low stock only', async () => {
      mockProducts([chair, desk])
      const { router, user } = renderApp('/products')
      await waitFor(() => expect(screen.getByRole('row', { name: /Standing desk/ })).toBeVisible())

      mockProducts([chair], { url: `${LIST_URL}&stock_lte=9` })
      await user.click(screen.getByRole('checkbox', { name: 'Low stock only' }))

      await waitFor(() => expect(screen.queryByRole('row', { name: /Standing desk/ })).toBeNull())
      expect(screen.getByRole('row', { name: /Ergonomic chair/ })).toBeVisible()
      expect(currentUrl(router)).toBe('/products?lowStock=true')
    })

    it('should read the filters from the URL when the page is opened', async () => {
      mockProducts([chair], { url: `${LIST_URL}&category=furniture&stock_lte=9` })
      renderApp('/products?category=furniture&lowStock=true')

      await waitFor(() =>
        expect(screen.getByRole('row', { name: /Ergonomic chair/ })).toBeVisible(),
      )
      expect(screen.getByRole('combobox', { name: 'Filter by category' })).toHaveTextContent(
        'Furniture',
      )
      expect(screen.getByRole('checkbox', { name: 'Low stock only' })).toBeChecked()
    })

    it('should offer to clear the filters when nothing matches them', async () => {
      mockProducts([])
      const { user } = renderApp('/products?lowStock=true')

      await waitFor(() => expect(screen.getByText('No products match your filters')).toBeVisible())

      mockProducts([desk], { url: LIST_URL })
      await user.click(screen.getByRole('button', { name: 'Clear filters' }))

      await waitFor(() => expect(screen.getByRole('row', { name: /Standing desk/ })).toBeVisible())
    })

    it('should say there are no products yet when the catalog is empty', async () => {
      mockProducts([])
      renderApp('/products')

      await waitFor(() => expect(screen.getByText('No products yet')).toBeVisible())
      expect(screen.queryByRole('button', { name: 'Clear filters' })).toBeNull()
    })

    it('should show an error when the list fails and load it again on retry', async () => {
      mockProducts([], { status: 500 })
      const { user } = renderApp('/products')

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not load products')

      mockProducts([desk])
      await user.click(screen.getByRole('button', { name: 'Retry' }))

      await waitFor(() => expect(screen.getByRole('row', { name: /Standing desk/ })).toBeVisible())
      expect(screen.queryByRole('alert')).toBeNull()
    })
  })
})
