import { signInAs, users } from '../../support/session'
import { chair, desk, LIST_URL, mockProducts, webcam } from './products.mocks'

describe('Products', () => {
  beforeEach(() => {
    signInAs(users.admin)
  })

  describe('List', () => {
    it('should show each product with its category, price, stock level and status', () => {
      mockProducts([chair, desk, webcam], { url: LIST_URL })
      cy.visit('/products')
      cy.wait('@getProducts')

      cy.findByRole('row', { name: /Standing desk/ })
        .should('contain.text', 'SKU-100')
        .and('contain.text', 'Furniture')
        .and('contain.text', '€489.00')
        .and('contain.text', '42')
        .and('contain.text', 'In stock')
        .and('contain.text', 'Active')
      cy.findByRole('row', { name: /Ergonomic chair/ }).should('contain.text', 'Low stock')
      cy.findByRole('row', { name: /Webcam 4K/ })
        .should('contain.text', 'Out of stock')
        .and('contain.text', 'Archived')
      cy.findByText('Showing 1–3 of 3 products').should('be.visible')
    })

    it('should search on the server and keep the term in the URL', () => {
      mockProducts([chair, desk])
      cy.visit('/products')
      cy.wait('@getProducts')

      mockProducts([desk], { url: `${LIST_URL}&q=desk` })
      cy.findByLabelText('Search products').type('desk')
      cy.findByRole('button', { name: 'Search' }).click()
      cy.wait('@getProducts')

      cy.findByRole('row', { name: /Ergonomic chair/ }).should('not.exist')
      cy.findByRole('row', { name: /Standing desk/ }).should('be.visible')
      cy.location('search').should('eq', '?search=desk')
    })

    it('should filter by category', () => {
      mockProducts([chair, webcam])
      cy.visit('/products')
      cy.wait('@getProducts')

      mockProducts([webcam], { url: `${LIST_URL}&category=electronics` })
      cy.findByRole('combobox', { name: 'Filter by category' }).click()
      cy.findByRole('option', { name: 'Electronics' }).click()
      cy.wait('@getProducts')

      cy.findByRole('row', { name: /Ergonomic chair/ }).should('not.exist')
      cy.findByRole('row', { name: /Webcam 4K/ }).should('be.visible')
      cy.location('search').should('eq', '?category=electronics')
    })

    it('should ask for products with fewer than ten units when showing low stock only', () => {
      mockProducts([chair, desk])
      cy.visit('/products')
      cy.wait('@getProducts')

      mockProducts([chair], { url: `${LIST_URL}&stock_lte=9` })
      cy.findByRole('checkbox', { name: 'Low stock only' }).click()
      cy.wait('@getProducts')

      cy.findByRole('row', { name: /Standing desk/ }).should('not.exist')
      cy.findByRole('row', { name: /Ergonomic chair/ }).should('be.visible')
      cy.location('search').should('eq', '?lowStock=true')
    })

    it('should read the filters from the URL when the page is opened', () => {
      mockProducts([chair], { url: `${LIST_URL}&category=furniture&stock_lte=9` })
      cy.visit('/products?category=furniture&lowStock=true')
      cy.wait('@getProducts')

      cy.findByRole('row', { name: /Ergonomic chair/ }).should('be.visible')
      cy.findByRole('combobox', { name: 'Filter by category' }).should('contain.text', 'Furniture')
      cy.findByRole('checkbox', { name: 'Low stock only' }).should(
        'have.attr',
        'aria-checked',
        'true',
      )
    })

    it('should offer to clear the filters when nothing matches them', () => {
      mockProducts([])
      cy.visit('/products?lowStock=true')
      cy.wait('@getProducts')

      cy.findByText('No products match your filters').should('be.visible')

      mockProducts([desk], { url: LIST_URL })
      cy.findByRole('button', { name: 'Clear filters' }).click()
      cy.wait('@getProducts')

      cy.findByRole('row', { name: /Standing desk/ }).should('be.visible')
    })

    it('should say there are no products yet when the catalog is empty', () => {
      mockProducts([])
      cy.visit('/products')
      cy.wait('@getProducts')

      cy.findByText('No products yet').should('be.visible')
      cy.findByRole('button', { name: 'Clear filters' }).should('not.exist')
    })

    it('should show an error when the list fails and load it again on retry', () => {
      mockProducts([], { status: 500 })
      cy.visit('/products')
      cy.wait('@getProducts')

      cy.findByRole('alert').should('contain.text', 'Could not load products')

      mockProducts([desk])
      cy.findByRole('button', { name: 'Retry' }).click()
      cy.wait('@getProducts')

      cy.findByRole('row', { name: /Standing desk/ }).should('be.visible')
      cy.findByRole('alert').should('not.exist')
    })
  })
})
