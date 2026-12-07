import { mockApi } from '../../support/api'
import { signInAs, users } from '../../support/session'
import { ada, alan, LIST_URL, mockCustomer, mockCustomers } from './customers.mocks'

const created = {
  id: 11,
  name: 'Hedy Lamarr',
  email: 'hedy@example.com',
  company: 'Frequency Hopping Inc',
  phone: '+1 555 0100',
  city: 'Vienna',
  country: 'Austria',
  status: 'active' as const,
  createdAt: '2026-12-06T10:00:00.000Z',
}

const fill = (label: string, value: string) => cy.findByLabelText(label).clear().type(value)

describe('Customers', () => {
  beforeEach(() => {
    signInAs(users.admin)
  })

  describe('List', () => {
    it('should show the customers by name, ten at a time, with their company, email, city and status', () => {
      mockCustomers([ada, alan], { url: LIST_URL })
      cy.visit('/customers')
      cy.wait('@getCustomers')

      cy.findByRole('row', { name: /Ada Lovelace/ })
        .should('contain.text', 'Analytical Engines Ltd')
        .and('contain.text', 'ada.lovelace@example.com')
        .and('contain.text', 'Madrid')
        .and('contain.text', 'Active')
      cy.findByRole('row', { name: /Alan Turing/ }).should('contain.text', 'Inactive')
      cy.findByText('Showing 1–2 of 2 customers').should('be.visible')
    })

    it('should search on the server and keep the term in the URL', () => {
      mockCustomers([ada, alan])
      cy.visit('/customers')
      cy.wait('@getCustomers')

      mockCustomers([alan], { url: `${LIST_URL}&q=turing` })
      cy.findByLabelText('Search customers').type('turing')
      cy.findByRole('button', { name: 'Search' }).click()
      cy.wait('@getCustomers')

      cy.findByRole('row', { name: /Ada Lovelace/ }).should('not.exist')
      cy.findByRole('row', { name: /Alan Turing/ }).should('be.visible')
      cy.location('search').should('eq', '?search=turing')
    })

    it('should filter by status and keep it in the URL', () => {
      mockCustomers([ada, alan])
      cy.visit('/customers')
      cy.wait('@getCustomers')

      mockCustomers([alan], { url: `${LIST_URL}&status=inactive` })
      cy.findByRole('combobox', { name: 'Filter by status' }).click()
      cy.findByRole('option', { name: 'Inactive' }).click()
      cy.wait('@getCustomers')

      cy.findByRole('row', { name: /Ada Lovelace/ }).should('not.exist')
      cy.findByRole('row', { name: /Alan Turing/ }).should('be.visible')
      cy.location('search').should('eq', '?status=inactive')
    })

    it('should read the filters from the URL when the page is opened', () => {
      mockCustomers([ada], { url: `${LIST_URL}&q=ada&status=active` })
      cy.visit('/customers?search=ada&status=active')
      cy.wait('@getCustomers')

      cy.findByRole('row', { name: /Ada Lovelace/ }).should('be.visible')
      cy.findByLabelText('Search customers').should('have.value', 'ada')
      cy.findByRole('combobox', { name: 'Filter by status' }).should('contain.text', 'Active')
    })

    it('should offer to clear the filters when nothing matches them', () => {
      mockCustomers([])
      cy.visit('/customers?search=nobody')
      cy.wait('@getCustomers')

      cy.findByText('No customers match your filters').should('be.visible')

      mockCustomers([ada], { url: LIST_URL })
      cy.findByRole('button', { name: 'Clear filters' }).click()
      cy.wait('@getCustomers')

      cy.findByRole('row', { name: /Ada Lovelace/ }).should('be.visible')
      cy.location('pathname').should('eq', '/customers')
      cy.location('search').should('eq', '')
    })

    it('should say there are no customers yet when the list is empty', () => {
      mockCustomers([])
      cy.visit('/customers')
      cy.wait('@getCustomers')

      cy.findByText('No customers yet').should('be.visible')
      cy.findByRole('button', { name: 'Clear filters' }).should('not.exist')
    })

    it('should show an error when the list fails and load it again on retry', () => {
      mockCustomers([], { status: 500 })
      cy.visit('/customers')
      cy.wait('@getCustomers')

      cy.findByRole('alert').should('contain.text', 'Could not load customers')

      mockCustomers([ada])
      cy.findByRole('button', { name: 'Retry' }).click()
      cy.wait('@getCustomers')

      cy.findByRole('row', { name: /Ada Lovelace/ }).should('be.visible')
      cy.findByRole('alert').should('not.exist')
    })
  })

  describe('Creating a customer', () => {
    it('should add an active customer and open it', () => {
      mockCustomers([ada])
      mockApi('createCustomer', {
        method: 'POST',
        url: '/api/customers',
        response: created,
        status: 201,
      })
      mockCustomer(created)
      cy.visit('/customers')
      cy.wait('@getCustomers')

      cy.findByRole('button', { name: 'New customer' }).click()
      cy.findByRole('dialog', { name: 'New customer' }).should('be.visible')
      fill('Name', 'Hedy Lamarr')
      fill('Email', 'hedy@example.com')
      fill('Company', 'Frequency Hopping Inc')
      fill('Phone', '+1 555 0100')
      fill('City', 'Vienna')
      fill('Country', 'Austria')
      cy.findByRole('button', { name: 'Add customer' }).click()
      cy.wait('@createCustomer')
        .its('request.body')
        .should((body) => {
          expect(body).to.deep.include({
            name: 'Hedy Lamarr',
            email: 'hedy@example.com',
            company: 'Frequency Hopping Inc',
            phone: '+1 555 0100',
            city: 'Vienna',
            country: 'Austria',
            status: 'active',
          })
          expect(body.createdAt).to.be.a('string')
        })

      cy.wait('@getCustomer')
      cy.findByText('Hedy Lamarr added').should('be.visible')
      cy.location('pathname').should('eq', '/customers/11')
      cy.findByRole('heading', { name: /Hedy Lamarr/, level: 1 }).should('be.visible')
    })

    it('should not send anything while the form is invalid', () => {
      mockCustomers([ada])
      mockApi('createCustomer', {
        method: 'POST',
        url: '/api/customers',
        response: created,
        status: 201,
      })
      cy.visit('/customers')
      cy.wait('@getCustomers')

      cy.findByRole('button', { name: 'New customer' }).click()
      fill('Email', 'not-an-email')
      cy.findByRole('button', { name: 'Add customer' }).click()

      cy.findByText('Enter a name').should('be.visible')
      cy.findByText('Enter a valid email').should('be.visible')
      cy.findByText('Enter a country').should('be.visible')
      cy.findByRole('dialog', { name: 'New customer' }).should('be.visible')
      cy.get('@createCustomer.all').should('have.length', 0)
    })
  })
})
