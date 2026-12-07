import { mockApi } from '../../support/api'
import { signInAs, users } from '../../support/session'
import { chair, mockProduct, mockSuppliers } from './products.mocks'

const created = {
  id: 16,
  sku: 'SKU-200',
  name: 'Desk lamp',
  category: 'office' as const,
  price: 59.9,
  stock: 25,
  supplierId: 2,
  active: true,
}

const fill = (label: string, value: string) => cy.findByLabelText(label).clear().type(value)

const choose = (label: string, option: string) => {
  cy.findByRole('combobox', { name: label }).click()
  cy.findByRole('option', { name: option }).click()
}

describe('Products', () => {
  beforeEach(() => {
    signInAs(users.admin)
  })

  describe('Creating a product', () => {
    it('should create the product and open it', () => {
      mockSuppliers()
      mockApi('createProduct', {
        method: 'POST',
        url: '/api/products',
        response: created,
        status: 201,
      })
      mockProduct(created)
      cy.visit('/products/new')
      cy.wait('@getSuppliers')

      fill('SKU', 'SKU-200')
      fill('Name', 'Desk lamp')
      choose('Category', 'Office')
      choose('Supplier', 'Shenzhen Electronics Co')
      fill('Price', '59.90')
      fill('Stock', '25')
      cy.findByRole('switch', { name: 'Active' }).should('have.attr', 'aria-checked', 'true')
      cy.findByRole('button', { name: 'Create product' }).click()

      cy.wait('@createProduct').its('request.body').should('deep.equal', {
        sku: 'SKU-200',
        name: 'Desk lamp',
        category: 'office',
        price: 59.9,
        stock: 25,
        supplierId: 2,
        active: true,
      })
      cy.wait('@getProduct')
      cy.findByText('Desk lamp created').should('be.visible')
      cy.location('pathname').should('eq', '/products/16')
      cy.findByRole('heading', { name: /Desk lamp/, level: 1 }).should('be.visible')
    })

    it('should not send anything while the form is invalid', () => {
      mockSuppliers()
      mockApi('createProduct', {
        method: 'POST',
        url: '/api/products',
        response: created,
        status: 201,
      })
      cy.visit('/products/new')
      cy.wait('@getSuppliers')

      fill('SKU', 'lamp-1')
      fill('Price', '-1')
      fill('Stock', '2.5')
      cy.findByRole('button', { name: 'Create product' }).click()

      cy.findByText('Use the format SKU-123').should('be.visible')
      cy.findByText('Enter a name').should('be.visible')
      cy.findByText('Choose a category').should('be.visible')
      cy.findByText('Choose a supplier').should('be.visible')
      cy.findByText('Cannot be negative').should('be.visible')
      cy.findByText('Use a whole number').should('be.visible')
      cy.get('@createProduct.all').should('have.length', 0)
    })

    it('should ask for a SKU when it is left empty', () => {
      mockSuppliers()
      cy.visit('/products/new')
      cy.wait('@getSuppliers')

      cy.findByRole('button', { name: 'Create product' }).click()

      cy.findByText('Enter a SKU').should('be.visible')
      cy.findByText('Enter a price').should('be.visible')
      cy.findByText('Enter the stock').should('be.visible')
    })
  })

  describe('Editing a product', () => {
    it('should load the product, archive it and save the new stock', () => {
      mockSuppliers()
      mockProduct(chair)
      const saved = { ...chair, stock: 0, active: false }
      mockApi('updateProduct', { method: 'PATCH', url: '/api/products/2', response: saved })
      cy.visit('/products/2')
      cy.wait(['@getProduct', '@getSuppliers'])

      cy.findByRole('heading', { name: /Ergonomic chair/, level: 1 }).should(
        'contain.text',
        'Low stock',
      )
      cy.findByLabelText('SKU').should('have.value', 'SKU-101')
      cy.findByRole('combobox', { name: 'Category' }).should('contain.text', 'Furniture')
      cy.findByRole('combobox', { name: 'Supplier' }).should('contain.text', 'Nordic Furniture AB')

      fill('Stock', '0')
      cy.findByRole('switch', { name: 'Active' }).click()
      cy.findByRole('button', { name: 'Save changes' }).click()

      cy.wait('@updateProduct').its('request.body').should('deep.equal', {
        sku: 'SKU-101',
        name: 'Ergonomic chair',
        category: 'furniture',
        price: 329,
        stock: 0,
        supplierId: 1,
        active: false,
      })
      cy.findByText('Ergonomic chair saved').should('be.visible')
      cy.findByRole('heading', { name: /Ergonomic chair/, level: 1 }).should(
        'contain.text',
        'Out of stock',
      )
    })

    it('should keep the changes and tell the user when saving fails', () => {
      mockSuppliers()
      mockProduct(chair)
      mockApi('updateProduct', {
        method: 'PATCH',
        url: '/api/products/2',
        response: { message: 'boom' },
        status: 500,
      })
      cy.visit('/products/2')
      cy.wait(['@getProduct', '@getSuppliers'])

      fill('Price', '299')
      cy.findByRole('button', { name: 'Save changes' }).click()
      cy.wait('@updateProduct')

      cy.findByText('Could not save Ergonomic chair').should('be.visible')
      cy.findByLabelText('Price').should('have.value', '299')
    })

    it('should say the product does not exist when the server answers 404', () => {
      mockSuppliers()
      mockProduct(chair, 404)
      cy.visit('/products/2')
      cy.wait('@getProduct')

      cy.findByRole('heading', { name: 'Product not found' }).should('be.visible')
      cy.findByRole('link', { name: 'Back to products' }).should('be.visible')
    })
  })
})
