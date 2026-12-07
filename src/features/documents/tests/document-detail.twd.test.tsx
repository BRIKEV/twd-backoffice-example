import Sinon from 'sinon'
import { useEffect } from 'react'
import { expect, screenDom, screenDomGlobal, twd, userEvent } from 'twd-js'
import { afterEach, beforeEach, describe, it } from 'twd-js/runner'

import { signInAs, users } from '@/testing/session'

import type { PdfViewerProps } from '../components/pdf-viewer'
import spreadsheet from '../spreadsheet'
import {
  contract,
  mockDelete,
  mockDocument,
  mockDocuments,
  receipt,
  statement,
} from './documents.mocks'

/** A stand-in for the pdf.js viewer: it reports `pages` pages, or fails when there are none. */
const fakePdfViewer = (pages?: number) =>
  function FakePdfViewer({ url, onLoad, onError }: PdfViewerProps) {
    useEffect(() => {
      if (pages === undefined) onError?.()
      else onLoad?.(pages)
    }, [onLoad, onError])
    return <p>Fake viewer showing {url}</p>
  }

const visitDocument = async (path: string) => {
  await twd.visit(path)
  await twd.waitForRequest('getDocument')
}

describe('Documents', () => {
  describe('Detail', () => {
    beforeEach(async () => {
      twd.clearRequestMockRules()
      twd.clearComponentMocks()
      Sinon.restore()
      await signInAs(users.admin)
    })

    afterEach(() => {
      Sinon.restore()
    })

    describe('PDF, with the viewer mocked', () => {
      it('should show how many pages the viewer found', async () => {
        twd.mockComponent('PdfViewer', fakePdfViewer(12))
        await mockDocument(contract)

        await visitDocument('/documents/1')

        twd.should(
          await screenDom.findByText('Fake viewer showing /samples/supply-agreement.pdf'),
          'be.visible',
        )
        twd.should(
          await screenDom.findByText(/1\.5 KB · 12 pages · Uploaded by Ana Torres/),
          'be.visible',
        )
      })

      it('should offer a download when the PDF cannot be shown', async () => {
        twd.mockComponent('PdfViewer', fakePdfViewer())
        await mockDocument(contract)

        await visitDocument('/documents/1')

        twd.should(await screenDom.findByText(/This PDF cannot be shown/), 'be.visible')
        const download = await screenDom.findByRole('link', {
          name: 'Download supply-agreement.pdf',
        })
        twd.should(download, 'have.attr', 'href', '/samples/supply-agreement.pdf')
        twd.should(download, 'have.attr', 'download', 'supply-agreement.pdf')
      })
    })

    describe('PDF, with the real viewer', () => {
      it('should render the pages of the PDF with pdf.js', async () => {
        await mockDocument(contract)

        await visitDocument('/documents/1')

        twd.should(await screenDom.findByRole('img', { name: 'Page 1 of 3' }), 'be.visible')
        twd.should(await screenDom.findByText(/3 pages/), 'be.visible')
        twd.should(await screenDom.findByRole('button', { name: 'Previous page' }), 'be.disabled')

        await userEvent.click(await screenDom.findByRole('button', { name: 'Next page' }))
        twd.should(await screenDom.findByRole('img', { name: 'Page 2 of 3' }), 'be.visible')
      })
    })

    describe('Spreadsheet, with the reader stubbed', () => {
      it('should preview every sheet', async () => {
        const read = Sinon.stub(spreadsheet, 'read').resolves([
          {
            name: 'November',
            rows: [
              ['Date', 'Description', 'Amount'],
              ['2026-11-03', 'Order ORD-1001', '1249.5'],
            ],
          },
          {
            name: 'Summary',
            rows: [
              ['Metric', 'Value'],
              ['Income', '1809.5'],
            ],
          },
        ])
        await mockDocument(statement)

        await visitDocument('/documents/2')

        const november = await screenDom.findByRole('table', { name: 'November' })
        twd.should(november, 'contain.text', 'Order ORD-1001')
        expect(read.alwaysCalledWithExactly('/samples/november-statement.xlsx')).to.equal(true)

        await userEvent.click(await screenDom.findByRole('tab', { name: 'Summary' }))
        twd.should(
          await screenDom.findByRole('table', { name: 'Summary' }),
          'contain.text',
          'Income',
        )
      })

      it('should show the first 50 rows of a long sheet', async () => {
        const rows = Array.from({ length: 120 }, (_, index) => [`Row ${index + 1}`])
        Sinon.stub(spreadsheet, 'read').resolves([{ name: 'Big', rows: [['Name'], ...rows] }])
        await mockDocument(statement)

        await visitDocument('/documents/2')

        twd.should(await screenDom.findByText('Showing the first 50 of 120 rows.'), 'be.visible')
        twd.should(await screenDom.findByRole('table', { name: 'Big' }), 'contain.text', 'Row 50')
        twd.should(
          await screenDom.findByRole('table', { name: 'Big' }),
          'not.contain.text',
          'Row 51',
        )
      })

      it('should offer a download when the spreadsheet cannot be read', async () => {
        Sinon.stub(spreadsheet, 'read').rejects(new Error('Corrupt file'))
        await mockDocument(statement)

        await visitDocument('/documents/2')

        twd.should(await screenDom.findByText(/This spreadsheet cannot be read/), 'be.visible')
        twd.should(
          await screenDom.findByRole('link', { name: 'Download november-statement.xlsx' }),
          'be.visible',
        )
      })
    })

    describe('Spreadsheet, with the real reader', () => {
      it('should read an Excel file', async () => {
        await mockDocument(statement)

        await visitDocument('/documents/2')

        const november = await screenDom.findByRole('table', { name: 'November' })
        twd.should(november, 'contain.text', 'Order ORD-1001')
        twd.should(november, 'contain.text', '2026-11-03')
        twd.should(await screenDom.findByRole('tab', { name: 'Summary' }), 'be.visible')
      })
    })

    it('should show an image as it is', async () => {
      await mockDocument(receipt)

      await visitDocument('/documents/3')

      const image = await screenDom.findByRole('img', { name: 'courier-receipt.png' })
      twd.should(image, 'have.attr', 'src', '/samples/courier-receipt.png')
    })

    it('should delete a document after confirming', async () => {
      twd.mockComponent('PdfViewer', fakePdfViewer(1))
      await mockDocument(contract)
      await mockDelete(contract)
      await mockDocuments([statement])
      await visitDocument('/documents/1')

      await userEvent.click(await screenDom.findByRole('button', { name: 'Delete' }))
      const dialog = await screenDomGlobal.findByRole('alertdialog')
      twd.should(dialog, 'contain.text', 'Delete supply-agreement.pdf?')
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Delete' }))
      await twd.waitForRequest('deleteDocument')

      twd.should(await screenDomGlobal.findByText('supply-agreement.pdf deleted'), 'be.visible')
      twd.should(
        await screenDom.findByRole('heading', { name: 'Documents', level: 1 }),
        'be.visible',
      )
    })

    it('should keep the document when it cannot be deleted', async () => {
      twd.mockComponent('PdfViewer', fakePdfViewer(1))
      await mockDocument(contract)
      await mockDelete(contract, 500)
      await visitDocument('/documents/1')

      await userEvent.click(await screenDom.findByRole('button', { name: 'Delete' }))
      await userEvent.click(await screenDomGlobal.findByRole('button', { name: 'Delete' }))
      await twd.waitForRequest('deleteDocument')

      twd.should(
        await screenDomGlobal.findByText('Could not delete supply-agreement.pdf'),
        'be.visible',
      )
      twd.should(
        await screenDom.findByRole('heading', { name: /supply-agreement\.pdf/ }),
        'be.visible',
      )
    })

    it('should say when the document does not exist', async () => {
      await mockDocument({ ...contract, id: 99 }, 404)

      await visitDocument('/documents/99')

      twd.should(
        await screenDom.findByRole('heading', { name: 'Document not found' }),
        'be.visible',
      )
    })

    it('should show an error when the document cannot be loaded and load it again', async () => {
      twd.mockComponent('PdfViewer', fakePdfViewer(1))
      await mockDocument(contract, 500)
      await visitDocument('/documents/1')

      twd.should(await screenDom.findByRole('alert'), 'contain.text', 'Could not load the document')

      await mockDocument(contract)
      await userEvent.click(await screenDom.findByRole('button', { name: 'Retry' }))

      twd.should(
        await screenDom.findByRole('heading', { name: /supply-agreement\.pdf/ }),
        'be.visible',
      )
    })
  })
})
