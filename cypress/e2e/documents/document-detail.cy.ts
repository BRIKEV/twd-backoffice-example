import { signInAs, users } from '../../support/session'
import {
  contract,
  mockDelete,
  mockDocument,
  mockDocuments,
  receipt,
  serveFile,
  statement,
} from './documents.mocks'

// TWD swaps the PdfViewer component (twd.mockComponent) and stubs spreadsheet.read (Sinon).
// Cypress cannot reach inside the running app, so these tests control the file the real viewer
// or reader downloads instead: generated PDFs and .xlsx files in cypress/fixtures/documents, or
// bytes that are not a valid file, served with cy.intercept for the document's /samples/… URL.
const servePdf = (file: string) => serveFile(contract.url, file)

const serveSpreadsheet = (file: string) => serveFile(statement.url, file)

const visitDocument = (path: string) => {
  cy.visit(path)
  cy.wait('@getDocument')
}

describe('Documents', () => {
  describe('Detail', () => {
    beforeEach(() => {
      signInAs(users.admin)
    })

    describe('PDF, with the viewer mocked', () => {
      it('should show how many pages the viewer found', () => {
        servePdf('twelve-pages.pdf')
        mockDocument(contract)

        visitDocument('/documents/1')

        cy.findByRole('img', { name: 'Page 1 of 12' }).should('be.visible')
        cy.get('@file.all').should('have.length.greaterThan', 0)
        cy.findByText(/1\.5 KB · 12 pages · Uploaded by Ana Torres/).should('be.visible')
      })

      it('should offer a download when the PDF cannot be shown', () => {
        servePdf('this is not a PDF')
        mockDocument(contract)

        visitDocument('/documents/1')

        cy.findByText(/This PDF cannot be shown/).should('be.visible')
        cy.findByRole('link', { name: 'Download supply-agreement.pdf' })
          .should('have.attr', 'href', '/samples/supply-agreement.pdf')
          .and('have.attr', 'download', 'supply-agreement.pdf')
      })
    })

    describe('PDF, with the real viewer', () => {
      it('should render the pages of the PDF with pdf.js', () => {
        mockDocument(contract)

        visitDocument('/documents/1')

        cy.findByRole('img', { name: 'Page 1 of 3' }).should('be.visible')
        cy.findByText(/3 pages/).should('be.visible')
        cy.findByRole('button', { name: 'Previous page' }).should('be.disabled')

        cy.findByRole('button', { name: 'Next page' }).click()
        cy.findByRole('img', { name: 'Page 2 of 3' }).should('be.visible')
      })
    })

    describe('Spreadsheet, with the reader stubbed', () => {
      it('should preview every sheet', () => {
        serveSpreadsheet('two-sheets.xlsx')
        mockDocument(statement)

        visitDocument('/documents/2')

        cy.findByRole('table', { name: 'November' }).should('contain.text', 'Order ORD-1001')
        // The intercept only answers the statement's URL, so a call proves the reader asked for it.
        cy.get('@file.all').should('have.length.greaterThan', 0)

        cy.findByRole('tab', { name: 'Summary' }).click()
        cy.findByRole('table', { name: 'Summary' }).should('contain.text', 'Income')
      })

      it('should show the first 50 rows of a long sheet', () => {
        serveSpreadsheet('long-sheet.xlsx')
        mockDocument(statement)

        visitDocument('/documents/2')

        cy.findByText('Showing the first 50 of 120 rows.').should('be.visible')
        cy.findByRole('table', { name: 'Big' })
          .should('contain.text', 'Row 50')
          .and('not.contain.text', 'Row 51')
      })

      it('should offer a download when the spreadsheet cannot be read', () => {
        serveSpreadsheet('Corrupt file')
        mockDocument(statement)

        visitDocument('/documents/2')

        cy.findByText(/This spreadsheet cannot be read/).should('be.visible')
        cy.findByRole('link', { name: 'Download november-statement.xlsx' }).should('be.visible')
      })
    })

    describe('Spreadsheet, with the real reader', () => {
      it('should read an Excel file', () => {
        mockDocument(statement)

        visitDocument('/documents/2')

        cy.findByRole('table', { name: 'November' })
          .should('contain.text', 'Order ORD-1001')
          .and('contain.text', '2026-11-03')
        cy.findByRole('tab', { name: 'Summary' }).should('be.visible')
      })
    })

    it('should show an image as it is', () => {
      mockDocument(receipt)

      visitDocument('/documents/3')

      cy.findByRole('img', { name: 'courier-receipt.png' }).should(
        'have.attr',
        'src',
        '/samples/courier-receipt.png',
      )
    })

    it('should delete a document after confirming', () => {
      servePdf('one-page.pdf')
      mockDocument(contract)
      mockDelete(contract)
      mockDocuments([statement])
      visitDocument('/documents/1')

      cy.findByRole('button', { name: 'Delete' }).click()
      cy.findByRole('alertdialog').should('contain.text', 'Delete supply-agreement.pdf?')
      // The page behind the dialog is aria-hidden, so the only "Delete" is the confirm button.
      cy.findByRole('button', { name: 'Delete' }).click()
      cy.wait('@deleteDocument')

      cy.findByText('supply-agreement.pdf deleted').should('be.visible')
      cy.findByRole('heading', { name: 'Documents', level: 1 }).should('be.visible')
    })

    it('should keep the document when it cannot be deleted', () => {
      servePdf('one-page.pdf')
      mockDocument(contract)
      mockDelete(contract, 500)
      visitDocument('/documents/1')

      cy.findByRole('button', { name: 'Delete' }).click()
      cy.findByRole('alertdialog').should('be.visible')
      cy.findByRole('button', { name: 'Delete' }).click()
      cy.wait('@deleteDocument')

      cy.findByText('Could not delete supply-agreement.pdf').should('be.visible')
      cy.findByRole('heading', { name: /supply-agreement\.pdf/ }).should('be.visible')
    })

    it('should say when the document does not exist', () => {
      mockDocument({ ...contract, id: 99 }, 404)

      visitDocument('/documents/99')

      cy.findByRole('heading', { name: 'Document not found' }).should('be.visible')
    })

    it('should show an error when the document cannot be loaded and load it again', () => {
      servePdf('one-page.pdf')
      mockDocument(contract, 500)
      visitDocument('/documents/1')

      cy.findByRole('alert').should('contain.text', 'Could not load the document')

      mockDocument(contract)
      cy.findByRole('button', { name: 'Retry' }).click()

      cy.findByRole('heading', { name: /supply-agreement\.pdf/ }).should('be.visible')
    })
  })
})
