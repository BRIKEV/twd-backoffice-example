import { expect, screenDom, screenDomGlobal, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

import { chair, desk, LIST_URL, mockProducts, webcam } from './products.mocks'

describe('Products', () => {
  beforeEach(async () => {
    twd.clearRequestMockRules()
    await signInAs(users.admin)
  })

  afterEach(() => {
    twd.clearRequestMockRules()
  })

  describe('List', () => {
    it('should show each product with its category, price, stock level and status', async () => {
      await mockProducts([chair, desk, webcam], { url: LIST_URL })
      await twd.visit('/products')
      await twd.waitForRequest('getProducts')

      const deskRow = await screenDom.findByRole('row', { name: /Standing desk/ })
      twd.should(deskRow, 'contain.text', 'SKU-100')
      twd.should(deskRow, 'contain.text', 'Furniture')
      twd.should(deskRow, 'contain.text', '€489.00')
      twd.should(deskRow, 'contain.text', '42')
      twd.should(deskRow, 'contain.text', 'In stock')
      twd.should(deskRow, 'contain.text', 'Active')
      twd.should(
        await screenDom.findByRole('row', { name: /Ergonomic chair/ }),
        'contain.text',
        'Low stock',
      )
      const webcamRow = await screenDom.findByRole('row', { name: /Webcam 4K/ })
      twd.should(webcamRow, 'contain.text', 'Out of stock')
      twd.should(webcamRow, 'contain.text', 'Archived')
      twd.should(await screenDom.findByText('Showing 1–3 of 3 products'), 'be.visible')
    })

    it('should search on the server and keep the term in the URL', async () => {
      await mockProducts([chair, desk])
      await twd.visit('/products')
      await twd.waitForRequest('getProducts')

      await mockProducts([desk], { url: `${LIST_URL}&q=desk` })
      await userEvent.type(await screenDom.findByLabelText('Search products'), 'desk')
      await userEvent.click(await screenDom.findByRole('button', { name: 'Search' }))
      await twd.waitForRequest('getProducts')

      await twd.waitFor(() => {
        expect(screenDom.queryByRole('row', { name: /Ergonomic chair/ })).to.equal(null)
      })
      twd.should(await screenDom.findByRole('row', { name: /Standing desk/ }), 'be.visible')
      await twd.url().should('contain.url', '/products?search=desk')
    })

    it('should filter by category', async () => {
      await mockProducts([chair, webcam])
      await twd.visit('/products')
      await twd.waitForRequest('getProducts')

      await mockProducts([webcam], { url: `${LIST_URL}&category=electronics` })
      await userEvent.click(await screenDom.findByRole('combobox', { name: 'Filter by category' }))
      await userEvent.click(await screenDomGlobal.findByRole('option', { name: 'Electronics' }))
      await twd.waitForRequest('getProducts')

      await twd.waitFor(() => {
        expect(screenDom.queryByRole('row', { name: /Ergonomic chair/ })).to.equal(null)
      })
      twd.should(await screenDom.findByRole('row', { name: /Webcam 4K/ }), 'be.visible')
      await twd.url().should('contain.url', '/products?category=electronics')
    })

    it('should ask for products with fewer than ten units when showing low stock only', async () => {
      await mockProducts([chair, desk])
      await twd.visit('/products')
      await twd.waitForRequest('getProducts')

      await mockProducts([chair], { url: `${LIST_URL}&stock_lte=9` })
      await userEvent.click(await screenDom.findByRole('checkbox', { name: 'Low stock only' }))
      await twd.waitForRequest('getProducts')

      await twd.waitFor(() => {
        expect(screenDom.queryByRole('row', { name: /Standing desk/ })).to.equal(null)
      })
      twd.should(await screenDom.findByRole('row', { name: /Ergonomic chair/ }), 'be.visible')
      await twd.url().should('contain.url', '/products?lowStock=true')
    })

    it('should read the filters from the URL when the page is opened', async () => {
      await mockProducts([chair], { url: `${LIST_URL}&category=furniture&stock_lte=9` })
      await twd.visit('/products?category=furniture&lowStock=true')
      await twd.waitForRequest('getProducts')

      twd.should(await screenDom.findByRole('row', { name: /Ergonomic chair/ }), 'be.visible')
      twd.should(
        await screenDom.findByRole('combobox', { name: 'Filter by category' }),
        'contain.text',
        'Furniture',
      )
      twd.should(
        await screenDom.findByRole('checkbox', { name: 'Low stock only' }),
        'have.attr',
        'aria-checked',
        'true',
      )
    })

    it('should offer to clear the filters when nothing matches them', async () => {
      await mockProducts([])
      await twd.visit('/products?lowStock=true')
      await twd.waitForRequest('getProducts')

      twd.should(await screenDom.findByText('No products match your filters'), 'be.visible')

      await mockProducts([desk], { url: LIST_URL })
      await userEvent.click(await screenDom.findByRole('button', { name: 'Clear filters' }))
      await twd.waitForRequest('getProducts')

      twd.should(await screenDom.findByRole('row', { name: /Standing desk/ }), 'be.visible')
    })

    it('should say there are no products yet when the catalog is empty', async () => {
      await mockProducts([])
      await twd.visit('/products')
      await twd.waitForRequest('getProducts')

      twd.should(await screenDom.findByText('No products yet'), 'be.visible')
      expect(screenDom.queryByRole('button', { name: 'Clear filters' })).to.equal(null)
    })

    it('should show an error when the list fails and load it again on retry', async () => {
      await mockProducts([], { status: 500 })
      await twd.visit('/products')
      await twd.waitForRequest('getProducts')

      twd.should(await screenDom.findByRole('alert'), 'contain.text', 'Could not load products')

      await mockProducts([desk])
      await userEvent.click(await screenDom.findByRole('button', { name: 'Retry' }))
      await twd.waitForRequest('getProducts')

      twd.should(await screenDom.findByRole('row', { name: /Standing desk/ }), 'be.visible')
      expect(screenDom.queryByRole('alert')).to.equal(null)
    })
  })
})
