import { signInAs, users } from '../../support/session'
import {
  contract,
  LIST_URL,
  mockDocument,
  mockDocuments,
  mockUpload,
  receipt,
  statement,
} from './documents.mocks'

const PDF_BYTES = '%PDF-1.4 a small contract'

const openUpload = () => {
  cy.findByRole('button', { name: 'Upload' }).click()
  return cy.findByRole('dialog', { name: 'Upload a document' }).should('be.visible')
}

// selectFile ignores the input's accept attribute, like TWD's `applyAccept: false`: the browser's
// file picker can be told to show every file, so the form has to refuse the ones it cannot
// preview by itself.
const chooseFile = (contents: Cypress.FileReferenceObject) =>
  cy.findByLabelText('File').selectFile(contents)

const dialog = () => cy.findByRole('dialog', { name: 'Upload a document' })

describe('Documents', () => {
  describe('List', () => {
    beforeEach(() => {
      signInAs(users.admin)
    })

    it('should list documents with their type, size and uploader', () => {
      mockDocuments([statement, receipt, contract], { url: LIST_URL })
      cy.visit('/documents')

      cy.findByRole('row', { name: /november-statement\.xlsx/ })
        .should('contain.text', 'Spreadsheet')
        .and('contain.text', '5.4 KB')
        .and('contain.text', 'Lena Vogel')
        .and('contain.text', '01 Dec 2026')
      cy.findByRole('link', { name: 'courier-receipt.png' }).should(
        'have.attr',
        'href',
        '/documents/3',
      )
    })

    it('should filter by type', () => {
      mockDocuments([statement, receipt, contract])
      cy.visit('/documents')
      cy.wait('@getDocuments')

      mockDocuments([contract], { url: `${LIST_URL}&kind=pdf` })
      cy.findByRole('combobox', { name: 'Filter by type' }).click()
      cy.findByRole('option', { name: 'PDF' }).click()

      cy.findByRole('row', { name: /supply-agreement\.pdf/ }).should('be.visible')
      cy.location('search').should('eq', '?kind=pdf')
    })

    it('should search by name', () => {
      mockDocuments([statement, receipt, contract])
      cy.visit('/documents')
      cy.wait('@getDocuments')

      mockDocuments([], { url: `${LIST_URL}&q=lease` })
      cy.findByLabelText('Search documents').type('lease')
      cy.findByRole('button', { name: 'Search' }).click()

      cy.findByText('No documents match your filters').should('be.visible')
      cy.location('search').should('eq', '?search=lease')

      mockDocuments([contract], { url: LIST_URL })
      cy.findByRole('button', { name: 'Clear filters' }).click()
      cy.findByRole('row', { name: /supply-agreement\.pdf/ }).should('be.visible')
    })

    it('should move between pages', () => {
      mockDocuments([contract], { url: LIST_URL, total: 12 })
      cy.visit('/documents')
      cy.findByText('Page 1 of 2').should('be.visible')

      mockDocuments([receipt], { url: '/api/documents?_page=2&_limit=10', total: 12 })
      cy.findByRole('button', { name: 'Next' }).click()

      cy.findByText('Showing 11–12 of 12 documents').should('be.visible')
      cy.findByRole('row', { name: /courier-receipt\.png/ }).should('be.visible')
      cy.location('search').should('eq', '?page=2')
    })

    it('should say there are no documents yet', () => {
      mockDocuments([])
      cy.visit('/documents')

      cy.findByText('No documents yet').should('be.visible')
    })

    it('should show an error when the documents cannot be loaded and load them again', () => {
      mockDocuments([], { status: 500 })
      cy.visit('/documents')

      cy.findByRole('alert').should('contain.text', 'Could not load documents')

      mockDocuments([contract])
      cy.findByRole('button', { name: 'Retry' }).click()
      cy.findByRole('row', { name: /supply-agreement\.pdf/ }).should('be.visible')
    })

    describe('Upload', () => {
      it('should upload a file and open it', () => {
        const uploaded = {
          ...contract,
          id: 13,
          name: 'nordic-contract.pdf',
          size: PDF_BYTES.length,
        }
        // TWD swaps the PDF viewer for a stub here; the real one opens the sample PDF at
        // contract.url, which the dev server serves, and the test does not look at it.
        mockDocuments([])
        mockUpload(uploaded)
        mockDocument(uploaded)
        cy.visit('/documents')

        openUpload()
        chooseFile({
          contents: Cypress.Buffer.from(PDF_BYTES),
          fileName: 'nordic-contract.pdf',
          mimeType: 'application/pdf',
        })
        dialog().should('contain.text', `nordic-contract.pdf · ${PDF_BYTES.length} B`)
        cy.findByRole('button', { name: 'Upload' }).click()
        cy.wait('@uploadDocument')
          .its('request.body')
          .should((body) => {
            expect(body.name).to.equal('nordic-contract.pdf')
            expect(body.kind).to.equal('pdf')
            expect(body.size).to.equal(PDF_BYTES.length)
            expect(body.uploadedBy).to.equal('Ana Torres')
            expect(body.url).to.equal(`data:application/pdf;base64,${btoa(PDF_BYTES)}`)
          })

        cy.findByText('nordic-contract.pdf uploaded').should('be.visible')
        cy.findByRole('heading', { name: /nordic-contract\.pdf/ }).should('be.visible')
        cy.location('pathname').should('eq', '/documents/13')
      })

      it('should refuse a file it cannot preview', () => {
        mockDocuments([])
        mockUpload(contract)
        cy.visit('/documents')

        openUpload()
        chooseFile({ contents: Cypress.Buffer.from('hello'), fileName: 'notes.docx', mimeType: '' })
        cy.findByRole('button', { name: 'Upload' }).click()

        dialog().should('contain.text', 'Upload a PDF, an Excel file (.xlsx) or an image')
        cy.get('@uploadDocument.all').should('have.length', 0)
      })

      it('should refuse a file over 2 MB', () => {
        mockDocuments([])
        mockUpload(contract)
        cy.visit('/documents')

        openUpload()
        chooseFile({
          contents: Cypress.Buffer.alloc(2 * 1024 * 1024 + 1),
          fileName: 'scan.pdf',
          mimeType: '',
        })
        cy.findByRole('button', { name: 'Upload' }).click()

        dialog().should('contain.text', 'Files can be up to 2.0 MB')
        cy.get('@uploadDocument.all').should('have.length', 0)
      })

      it('should ask for a file before uploading', () => {
        mockDocuments([])
        cy.visit('/documents')

        openUpload()
        cy.findByRole('button', { name: 'Upload' }).click()

        dialog().should('contain.text', 'Choose a file')
      })

      it('should keep the dialog open when the upload fails', () => {
        mockDocuments([])
        mockUpload(contract, 500)
        cy.visit('/documents')

        openUpload()
        chooseFile({
          contents: Cypress.Buffer.from(PDF_BYTES),
          fileName: 'broken-upload.pdf',
          mimeType: 'application/pdf',
        })
        cy.findByRole('button', { name: 'Upload' }).click()
        cy.wait('@uploadDocument')

        cy.findByText('Could not upload broken-upload.pdf').should('be.visible')
        dialog().should('be.visible')
      })
    })
  })
})
