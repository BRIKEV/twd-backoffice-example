import { mockApi } from '../../support/api'
import { signInAs, users } from '../../support/session'
import {
  lisbon,
  mockSupplier,
  mockSupplierProducts,
  nordic,
  nordicProducts,
} from './suppliers.mocks'

const openSupplier = (supplier = nordic, products = nordicProducts) => {
  mockSupplier(supplier)
  mockSupplierProducts(supplier.id, products)
  cy.visit(`/suppliers/${supplier.id}`)
  cy.wait(['@getSupplier', '@getSupplierProducts'])
}

describe('Suppliers', () => {
  beforeEach(() => {
    signInAs(users.admin)
  })

  describe('Detail', () => {
    it('should show the contact details and the products it supplies', () => {
      openSupplier()

      cy.findByRole('heading', { name: /Nordic Furniture AB/, level: 1 }).should(
        'contain.text',
        'Active',
      )
      cy.findByText('Astrid Lindqvist').should('be.visible')
      cy.findByText('astrid@nordic.example.com').should('be.visible')
      cy.findByText('+00 555 1000').should('be.visible')

      cy.findByRole('table', { name: 'Supplied products' }).should('be.visible')
      cy.findByRole('row', { name: /Ergonomic chair/ })
        .should('contain.text', 'SKU-101')
        .and('contain.text', '€329.00')
      cy.findByRole('link', { name: 'Standing desk' }).should('have.attr', 'href', '/products/1')
    })

    it('should say when the supplier has no products', () => {
      openSupplier(lisbon, [])

      cy.findByText('This supplier has no products yet').should('be.visible')
    })

    it('should say the supplier does not exist when the server answers 404', () => {
      mockSupplier(nordic, 404)
      mockSupplierProducts(nordic.id, [])
      cy.visit('/suppliers/1')
      cy.wait('@getSupplier')

      cy.findByRole('heading', { name: 'Supplier not found' }).should('be.visible')
      cy.findByRole('link', { name: 'Back to suppliers' }).should('be.visible')
    })
  })

  describe('Changing a supplier', () => {
    it('should edit the contact details in a dialog', () => {
      openSupplier()
      const saved = { ...nordic, contactName: 'Erik Nilsson' }
      mockApi('updateSupplier', { method: 'PATCH', url: '/api/suppliers/1', response: saved })

      cy.findByRole('button', { name: 'Edit' }).click()
      cy.findByRole('dialog', { name: 'Edit Nordic Furniture AB' }).should('be.visible')
      cy.findByLabelText('Contact name').should('have.value', 'Astrid Lindqvist')
      cy.findByLabelText('Contact name').clear().type('Erik Nilsson')
      cy.findByRole('button', { name: 'Save changes' }).click()

      cy.wait('@updateSupplier').its('request.body').should('deep.equal', {
        name: 'Nordic Furniture AB',
        contactName: 'Erik Nilsson',
        email: 'astrid@nordic.example.com',
        phone: '+00 555 1000',
        country: 'Sweden',
      })
      cy.findByRole('dialog').should('not.exist')
      cy.findByText('Nordic Furniture AB saved').should('be.visible')
      cy.findByText('Erik Nilsson').should('be.visible')
    })

    it('should deactivate a supplier only after the user confirms', () => {
      openSupplier()
      mockApi('setActive', {
        method: 'PATCH',
        url: '/api/suppliers/1',
        response: { ...nordic, active: false },
      })

      cy.findByRole('button', { name: 'Deactivate' }).click()
      cy.findByRole('alertdialog', { name: 'Deactivate Nordic Furniture AB?' }).should('be.visible')
      cy.findByRole('button', { name: 'Keep it' }).click()
      cy.findByRole('alertdialog').should('not.exist')
      cy.get('@setActive.all').should('have.length', 0)

      cy.findByRole('button', { name: 'Deactivate' }).click()
      cy.findByRole('alertdialog', { name: 'Deactivate Nordic Furniture AB?' }).should('be.visible')
      // The page behind the dialog is aria-hidden, so the only visible "Deactivate" is the confirm button.
      cy.findByRole('button', { name: 'Deactivate' }).click()

      cy.wait('@setActive').its('request.body').should('deep.equal', { active: false })
      cy.findByText('Nordic Furniture AB deactivated').should('be.visible')
      cy.findByRole('heading', { name: /Nordic Furniture AB/, level: 1 }).should(
        'contain.text',
        'Inactive',
      )
      cy.findByRole('button', { name: 'Reactivate' }).should('be.visible')
    })

    it('should reactivate an inactive supplier', () => {
      openSupplier(lisbon, [])
      mockApi('setActive', {
        method: 'PATCH',
        url: '/api/suppliers/5',
        response: { ...lisbon, active: true },
      })

      cy.findByRole('button', { name: 'Reactivate' }).click()

      cy.wait('@setActive').its('request.body').should('deep.equal', { active: true })
      cy.findByText('Lisbon Paper Works reactivated').should('be.visible')
      cy.findByRole('button', { name: 'Deactivate' }).should('be.visible')
    })

    it('should keep the supplier active and tell the user when deactivating fails', () => {
      openSupplier()
      mockApi('setActive', {
        method: 'PATCH',
        url: '/api/suppliers/1',
        response: { message: 'boom' },
        status: 500,
      })

      cy.findByRole('button', { name: 'Deactivate' }).click()
      cy.findByRole('alertdialog').findByRole('button', { name: 'Deactivate' }).click()
      cy.wait('@setActive')

      cy.findByText('Could not update Nordic Furniture AB').should('be.visible')
      cy.findByRole('heading', { name: /Nordic Furniture AB/, level: 1 }).should(
        'contain.text',
        'Active',
      )
    })
  })
})
