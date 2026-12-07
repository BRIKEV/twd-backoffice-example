import { expect, screenDom, screenDomGlobal, twd, userEvent } from 'twd-js'
import { beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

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

const openUpload = async () => {
  await userEvent.click(await screenDom.findByRole('button', { name: 'Upload' }))
  return screenDomGlobal.findByRole('dialog', { name: 'Upload a document' })
}

const chooseFile = async (file: File) =>
  // applyAccept off: the browser's file picker can be told to show every file, so the form
  // has to refuse the ones it cannot preview by itself.
  userEvent.upload(await screenDomGlobal.findByLabelText('File'), file, { applyAccept: false })

describe('Documents', () => {
  describe('List', () => {
    beforeEach(async () => {
      twd.clearRequestMockRules()
      twd.clearComponentMocks()
      await signInAs(users.admin)
    })

    it('should list documents with their type, size and uploader', async () => {
      await mockDocuments([statement, receipt, contract], { url: LIST_URL })
      await twd.visit('/documents', true)

      const row = await screenDom.findByRole('row', { name: /november-statement\.xlsx/ })
      twd.should(row, 'contain.text', 'Spreadsheet')
      twd.should(row, 'contain.text', '5.4 KB')
      twd.should(row, 'contain.text', 'Lena Vogel')
      twd.should(row, 'contain.text', '01 Dec 2026')
      twd.should(
        await screenDom.findByRole('link', { name: 'courier-receipt.png' }),
        'have.attr',
        'href',
        '/documents/3',
      )
    })

    it('should filter by type', async () => {
      await mockDocuments([statement, receipt, contract])
      await twd.visit('/documents', true)
      await twd.waitForRequest('getDocuments')

      await mockDocuments([contract], { url: `${LIST_URL}&kind=pdf` })
      await userEvent.click(await screenDom.findByRole('combobox', { name: 'Filter by type' }))
      await userEvent.click(await screenDomGlobal.findByRole('option', { name: 'PDF' }))

      twd.should(await screenDom.findByRole('row', { name: /supply-agreement\.pdf/ }), 'be.visible')
      await twd.url().should('contain.url', '/documents?kind=pdf')
    })

    it('should search by name', async () => {
      await mockDocuments([statement, receipt, contract])
      await twd.visit('/documents', true)
      await twd.waitForRequest('getDocuments')

      await mockDocuments([], { url: `${LIST_URL}&q=lease` })
      await userEvent.type(await screenDom.findByLabelText('Search documents'), 'lease')
      await userEvent.click(await screenDom.findByRole('button', { name: 'Search' }))

      twd.should(await screenDom.findByText('No documents match your filters'), 'be.visible')
      await twd.url().should('contain.url', '/documents?search=lease')

      await mockDocuments([contract], { url: LIST_URL })
      await userEvent.click(await screenDom.findByRole('button', { name: 'Clear filters' }))
      twd.should(await screenDom.findByRole('row', { name: /supply-agreement\.pdf/ }), 'be.visible')
    })

    it('should move between pages', async () => {
      await mockDocuments([contract], { url: LIST_URL, total: 12 })
      await twd.visit('/documents', true)
      twd.should(await screenDom.findByText('Page 1 of 2'), 'be.visible')

      await mockDocuments([receipt], { url: '/api/documents?_page=2&_limit=10', total: 12 })
      await userEvent.click(await screenDom.findByRole('button', { name: 'Next' }))

      twd.should(await screenDom.findByText('Showing 11–12 of 12 documents'), 'be.visible')
      twd.should(await screenDom.findByRole('row', { name: /courier-receipt\.png/ }), 'be.visible')
      await twd.url().should('contain.url', '/documents?page=2')
    })

    it('should say there are no documents yet', async () => {
      await mockDocuments([])
      await twd.visit('/documents', true)

      twd.should(await screenDom.findByText('No documents yet'), 'be.visible')
    })

    it('should show an error when the documents cannot be loaded and load them again', async () => {
      await mockDocuments([], { status: 500 })
      await twd.visit('/documents', true)

      twd.should(await screenDom.findByRole('alert'), 'contain.text', 'Could not load documents')

      await mockDocuments([contract])
      await userEvent.click(await screenDom.findByRole('button', { name: 'Retry' }))
      twd.should(await screenDom.findByRole('row', { name: /supply-agreement\.pdf/ }), 'be.visible')
    })

    describe('Upload', () => {
      it('should upload a file and open it', async () => {
        const uploaded = {
          ...contract,
          id: 13,
          name: 'nordic-contract.pdf',
          size: PDF_BYTES.length,
        }
        twd.mockComponent('PdfViewer', () => <p>Fake viewer</p>)
        await mockDocuments([])
        await mockUpload(uploaded)
        await mockDocument(uploaded)
        await twd.visit('/documents', true)

        const dialog = await openUpload()
        await chooseFile(new File([PDF_BYTES], 'nordic-contract.pdf', { type: 'application/pdf' }))
        twd.should(dialog, 'contain.text', `nordic-contract.pdf · ${PDF_BYTES.length} B`)
        await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Upload' }))
        const upload = await twd.waitForRequest('uploadDocument')

        const body = upload.request as Record<string, unknown>
        expect(body.name).to.equal('nordic-contract.pdf')
        expect(body.kind).to.equal('pdf')
        expect(body.size).to.equal(PDF_BYTES.length)
        expect(body.uploadedBy).to.equal('Ana Torres')
        expect(body.url).to.equal(`data:application/pdf;base64,${btoa(PDF_BYTES)}`)
        twd.should(await screenDomGlobal.findByText('nordic-contract.pdf uploaded'), 'be.visible')
        twd.should(
          await screenDom.findByRole('heading', { name: /nordic-contract\.pdf/ }),
          'be.visible',
        )
        await twd.url().should('contain.url', '/documents/13')
      })

      it('should refuse a file it cannot preview', async () => {
        await mockDocuments([])
        await mockUpload(contract)
        await twd.visit('/documents', true)

        const dialog = await openUpload()
        await chooseFile(new File(['hello'], 'notes.docx'))
        await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Upload' }))

        twd.should(dialog, 'contain.text', 'Upload a PDF, an Excel file (.xlsx) or an image')
        expect(twd.getRequestCount('uploadDocument')).to.equal(0)
      })

      it('should refuse a file over 2 MB', async () => {
        await mockDocuments([])
        await mockUpload(contract)
        await twd.visit('/documents', true)

        const dialog = await openUpload()
        await chooseFile(new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'scan.pdf'))
        await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Upload' }))

        twd.should(dialog, 'contain.text', 'Files can be up to 2.0 MB')
        expect(twd.getRequestCount('uploadDocument')).to.equal(0)
      })

      it('should ask for a file before uploading', async () => {
        await mockDocuments([])
        await twd.visit('/documents', true)

        const dialog = await openUpload()
        await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Upload' }))

        twd.should(dialog, 'contain.text', 'Choose a file')
      })

      it('should keep the dialog open when the upload fails', async () => {
        await mockDocuments([])
        await mockUpload(contract, 500)
        await twd.visit('/documents', true)

        const dialog = await openUpload()
        await chooseFile(new File([PDF_BYTES], 'broken-upload.pdf', { type: 'application/pdf' }))
        await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Upload' }))
        await twd.waitForRequest('uploadDocument')

        twd.should(
          await screenDomGlobal.findByText('Could not upload broken-upload.pdf'),
          'be.visible',
        )
        twd.should(dialog, 'be.visible')
      })
    })
  })
})
