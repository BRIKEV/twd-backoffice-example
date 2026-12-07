import { mockApi } from '../../support/api'
import { signInAs, users } from '../../support/session'
import {
  LIST_URL,
  lisbon,
  mockSupplier,
  mockSupplierProducts,
  mockSuppliers,
  nordic,
} from './suppliers.mocks'

const created = {
  id: 7,
  name: 'Atlas Office Supply',
  contactName: 'Nadia Benali',
  email: 'nadia@atlas.example.com',
  phone: '+00 555 7000',
  country: 'Morocco',
  active: true,
}

const fill = (label: string, value: string) => cy.findByLabelText(label).clear().type(value)

describe('Suppliers', () => {
  beforeEach(() => {
    signInAs(users.admin)
  })

  describe('List', () => {
    it('should show the suppliers by name with their contact, email, country and status', () => {
      mockSuppliers([lisbon, nordic], { url: LIST_URL })
      cy.visit('/suppliers')
      cy.wait('@getSuppliers')

      cy.findByRole('row', { name: /Nordic Furniture AB/ })
        .should('contain.text', 'Astrid Lindqvist')
        .and('contain.text', 'astrid@nordic.example.com')
        .and('contain.text', 'Sweden')
        .and('contain.text', 'Active')
      cy.findByRole('row', { name: /Lisbon Paper Works/ }).should('contain.text', 'Inactive')
      cy.findByText('Showing 1–2 of 2 suppliers').should('be.visible')
    })

    it('should search on the server and keep the term in the URL', () => {
      mockSuppliers([lisbon, nordic])
      cy.visit('/suppliers')
      cy.wait('@getSuppliers')

      mockSuppliers([nordic], { url: `${LIST_URL}&q=nordic` })
      cy.findByLabelText('Search suppliers').type('nordic')
      cy.findByRole('button', { name: 'Search' }).click()
      cy.wait('@getSuppliers')

      cy.findByRole('row', { name: /Lisbon Paper Works/ }).should('not.exist')
      cy.findByRole('row', { name: /Nordic Furniture AB/ }).should('be.visible')
      cy.location('search').should('eq', '?search=nordic')
    })

    it('should ask for inactive suppliers only when filtering by inactive', () => {
      mockSuppliers([lisbon, nordic])
      cy.visit('/suppliers')
      cy.wait('@getSuppliers')

      mockSuppliers([lisbon], { url: `${LIST_URL}&active=false` })
      cy.findByRole('combobox', { name: 'Filter by status' }).click()
      cy.findByRole('option', { name: 'Inactive' }).click()
      cy.wait('@getSuppliers')

      cy.findByRole('row', { name: /Nordic Furniture AB/ }).should('not.exist')
      cy.findByRole('row', { name: /Lisbon Paper Works/ }).should('be.visible')
      cy.location('search').should('eq', '?status=inactive')
    })

    it('should read the active filter from the URL when the page is opened', () => {
      mockSuppliers([nordic], { url: `${LIST_URL}&active=true` })
      cy.visit('/suppliers?status=active')
      cy.wait('@getSuppliers')

      cy.findByRole('row', { name: /Nordic Furniture AB/ }).should('be.visible')
      cy.findByRole('combobox', { name: 'Filter by status' }).should('contain.text', 'Active')
    })

    it('should say there are no suppliers yet when the list is empty', () => {
      mockSuppliers([])
      cy.visit('/suppliers')
      cy.wait('@getSuppliers')

      cy.findByText('No suppliers yet').should('be.visible')
    })

    it('should show an error when the list fails and load it again on retry', () => {
      mockSuppliers([], { status: 500 })
      cy.visit('/suppliers')
      cy.wait('@getSuppliers')

      cy.findByRole('alert').should('contain.text', 'Could not load suppliers')

      mockSuppliers([nordic])
      cy.findByRole('button', { name: 'Retry' }).click()
      cy.wait('@getSuppliers')

      cy.findByRole('row', { name: /Nordic Furniture AB/ }).should('be.visible')
      cy.findByRole('alert').should('not.exist')
    })
  })

  describe('Creating a supplier', () => {
    it('should add an active supplier and open it', () => {
      mockSuppliers([nordic])
      mockApi('createSupplier', {
        method: 'POST',
        url: '/api/suppliers',
        response: created,
        status: 201,
      })
      mockSupplier(created)
      mockSupplierProducts(created.id, [])
      cy.visit('/suppliers')
      cy.wait('@getSuppliers')

      cy.findByRole('button', { name: 'New supplier' }).click()
      cy.findByRole('dialog', { name: 'New supplier' }).should('be.visible')
      fill('Name', 'Atlas Office Supply')
      fill('Contact name', 'Nadia Benali')
      fill('Email', 'nadia@atlas.example.com')
      fill('Phone', '+00 555 7000')
      fill('Country', 'Morocco')
      cy.findByRole('button', { name: 'Add supplier' }).click()

      cy.wait('@createSupplier').its('request.body').should('deep.equal', {
        name: 'Atlas Office Supply',
        contactName: 'Nadia Benali',
        email: 'nadia@atlas.example.com',
        phone: '+00 555 7000',
        country: 'Morocco',
        active: true,
      })
      cy.wait(['@getSupplier', '@getSupplierProducts'])
      cy.findByText('Atlas Office Supply added').should('be.visible')
      cy.location('pathname').should('eq', '/suppliers/7')
      cy.findByRole('heading', { name: /Atlas Office Supply/, level: 1 }).should('be.visible')
    })

    it('should not send anything while the form is invalid', () => {
      mockSuppliers([nordic])
      mockApi('createSupplier', {
        method: 'POST',
        url: '/api/suppliers',
        response: created,
        status: 201,
      })
      cy.visit('/suppliers')
      cy.wait('@getSuppliers')

      cy.findByRole('button', { name: 'New supplier' }).click()
      fill('Email', 'nadia@')
      cy.findByRole('button', { name: 'Add supplier' }).click()

      cy.findByText('Enter a name').should('be.visible')
      cy.findByText('Enter a contact name').should('be.visible')
      cy.findByText('Enter a valid email').should('be.visible')
      cy.get('@createSupplier.all').should('have.length', 0)
    })
  })
})
