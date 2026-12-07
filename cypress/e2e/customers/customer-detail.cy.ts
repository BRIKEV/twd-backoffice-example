import { mockApi } from '../../support/api'
import { signInAs, users } from '../../support/session'
import { ada, adaOrders, alan, mockCustomer, mockCustomerOrders } from './customers.mocks'

const openCustomer = (customer = ada, orders = adaOrders) => {
  mockCustomer(customer)
  mockCustomerOrders(customer.id, orders)
  cy.visit(`/customers/${customer.id}`)
  cy.wait('@getCustomer')
}

const customerHeading = () => cy.findByRole('heading', { name: /Ada Lovelace/, level: 1 })

describe('Customers', () => {
  beforeEach(() => {
    signInAs(users.admin)
  })

  describe('Detail', () => {
    it('should show the contact details in the overview', () => {
      openCustomer()

      customerHeading().should('contain.text', 'Active')
      cy.findByText('Analytical Engines Ltd · Customer since 05 Jan 2025').should('be.visible')
      cy.findByRole('tab', { name: 'Overview', selected: true }).should('be.visible')
      cy.findByText('ada.lovelace@example.com').should('be.visible')
      cy.findByText('+34 600 100 200').should('be.visible')
      cy.findByText('Madrid, Spain').should('be.visible')
    })

    it('should list the orders of the customer, newest first, in the orders tab', () => {
      openCustomer()

      cy.findByRole('tab', { name: 'Orders' }).click()
      cy.wait('@getCustomerOrders')

      cy.findByRole('table', { name: 'Customer orders' }).should('be.visible')
      cy.findByRole('row', { name: /ORD-1003/ })
        .should('contain.text', 'Paid')
        .and('contain.text', '€489.00')
        .and('contain.text', '02 Jan 2026')
      cy.findByRole('row', { name: /ORD-1007/ }).should('contain.text', '€99.00')
      cy.findByRole('link', { name: 'ORD-1003' }).should('have.attr', 'href', '/orders/1003')
    })

    it('should say when the customer has no orders', () => {
      openCustomer(alan, [])

      cy.findByRole('tab', { name: 'Orders' }).click()
      cy.wait('@getCustomerOrders')

      cy.findByText('This customer has no orders yet').should('be.visible')
    })

    it('should say the customer does not exist when the server answers 404', () => {
      mockCustomer(ada, 404)
      cy.visit('/customers/1')
      cy.wait('@getCustomer')

      cy.findByRole('heading', { name: 'Customer not found' }).should('be.visible')
      cy.findByRole('link', { name: 'Back to customers' }).should('be.visible')
    })

    it('should show an error for any other failure', () => {
      mockCustomer(ada, 500)
      cy.visit('/customers/1')
      cy.wait('@getCustomer')

      cy.findByRole('alert').should('contain.text', 'Could not load the customer')
    })
  })

  describe('Changing a customer', () => {
    it('should edit the contact details in a dialog', () => {
      openCustomer()
      const saved = { ...ada, city: 'Seville' }
      mockApi('updateCustomer', { method: 'PATCH', url: '/api/customers/1', response: saved })

      cy.findByRole('button', { name: 'Edit' }).click()
      cy.findByRole('dialog', { name: 'Edit Ada Lovelace' }).should('be.visible')
      cy.findByLabelText('Email').should('have.value', ada.email)
      cy.findByLabelText('City').clear().type('Seville')
      cy.findByRole('button', { name: 'Save changes' }).click()
      cy.wait('@updateCustomer').its('request.body').should('deep.equal', {
        name: 'Ada Lovelace',
        email: 'ada.lovelace@example.com',
        company: 'Analytical Engines Ltd',
        phone: '+34 600 100 200',
        city: 'Seville',
        country: 'Spain',
      })

      cy.findByRole('dialog').should('not.exist')
      cy.findByText('Ada Lovelace saved').should('be.visible')
      cy.findByText('Seville, Spain').should('be.visible')
    })

    it('should deactivate an active customer', () => {
      openCustomer()
      mockApi('changeStatus', {
        method: 'PATCH',
        url: '/api/customers/1',
        response: { ...ada, status: 'inactive' },
      })

      cy.findByRole('button', { name: 'Deactivate' }).click()
      cy.wait('@changeStatus').its('request.body').should('deep.equal', { status: 'inactive' })

      cy.findByText('Ada Lovelace deactivated').should('be.visible')
      customerHeading().should('contain.text', 'Inactive')
      cy.findByRole('button', { name: 'Activate' }).should('be.visible')
    })

    it('should activate an inactive customer', () => {
      openCustomer(alan)
      mockApi('changeStatus', {
        method: 'PATCH',
        url: '/api/customers/3',
        response: { ...alan, status: 'active' },
      })

      cy.findByRole('button', { name: 'Activate' }).click()
      cy.wait('@changeStatus').its('request.body').should('deep.equal', { status: 'active' })

      cy.findByRole('button', { name: 'Deactivate' }).should('be.visible')
    })

    it('should keep the status and tell the user when the change fails', () => {
      openCustomer()
      mockApi('changeStatus', {
        method: 'PATCH',
        url: '/api/customers/1',
        response: { message: 'boom' },
        status: 500,
      })

      cy.findByRole('button', { name: 'Deactivate' }).click()
      cy.wait('@changeStatus')

      cy.findByText('Could not update Ada Lovelace').should('be.visible')
      cy.findByRole('button', { name: 'Deactivate' }).should('be.visible')
    })
  })
})
