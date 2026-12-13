import { screen, waitFor, within } from '@testing-library/react'
import { useEffect } from 'react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vite-plus/test'

import { PdfViewer, type PdfViewerProps } from '@/features/documents/components/pdf-viewer'
import spreadsheet from '@/features/documents/spreadsheet'

import { renderApp } from '../support/render'
import { signInAs, users } from '../support/session'
import {
  contract,
  mockDelete,
  mockDocument,
  mockDocuments,
  receipt,
  serveSample,
  statement,
} from './documents.mocks'

// The PDF viewer stays real unless a test swaps it with `mockImplementation`.
vi.mock('@/features/documents/components/pdf-viewer', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/documents/components/pdf-viewer')>()
  return { ...actual, PdfViewer: vi.fn(actual.PdfViewer) }
})

/** A stand-in for the pdf.js viewer: it reports `pages` pages, or fails when there are none. */
const fakePdfViewer = (pages?: number) =>
  function FakePdfViewer({ url, onLoad, onError }: PdfViewerProps) {
    useEffect(() => {
      if (pages === undefined) onError?.()
      else onLoad?.(pages)
    }, [onLoad, onError])
    return <p>Fake viewer showing {url}</p>
  }

describe('Documents', () => {
  describe('Detail', () => {
    beforeEach(async () => {
      vi.mocked(PdfViewer).mockReset()
      await signInAs(users.admin)
    })

    afterEach(() => {
      vi.restoreAllMocks()
    })

    describe('PDF, with the viewer mocked', () => {
      it('should show how many pages the viewer found', async () => {
        vi.mocked(PdfViewer).mockImplementation(fakePdfViewer(12))
        mockDocument(contract)

        renderApp('/documents/1')

        await waitFor(() =>
          expect(
            screen.getByText('Fake viewer showing /samples/supply-agreement.pdf'),
          ).toBeVisible(),
        )
        await waitFor(() =>
          expect(screen.getByText(/1\.5 KB · 12 pages · Uploaded by Ana Torres/)).toBeVisible(),
        )
      })

      it('should offer a download when the PDF cannot be shown', async () => {
        vi.mocked(PdfViewer).mockImplementation(fakePdfViewer())
        mockDocument(contract)

        renderApp('/documents/1')

        await waitFor(() => expect(screen.getByText(/This PDF cannot be shown/)).toBeVisible())
        const download = screen.getByRole('link', { name: 'Download supply-agreement.pdf' })
        expect(download).toHaveAttribute('href', '/samples/supply-agreement.pdf')
        expect(download).toHaveAttribute('download', 'supply-agreement.pdf')
      })
    })

    describe('PDF, with the real viewer', () => {
      it('should render the pages of the PDF with pdf.js', async () => {
        serveSample(contract.url)
        mockDocument(contract)

        const { user } = renderApp('/documents/1')

        await waitFor(() => expect(screen.getByRole('img', { name: 'Page 1 of 3' })).toBeVisible())
        expect(screen.getByText(/3 pages/)).toBeVisible()
        expect(screen.getByRole('button', { name: 'Previous page' })).toBeDisabled()

        await user.click(screen.getByRole('button', { name: 'Next page' }))
        await waitFor(() => expect(screen.getByRole('img', { name: 'Page 2 of 3' })).toBeVisible())
      })
    })

    describe('Spreadsheet, with the reader stubbed', () => {
      it('should preview every sheet', async () => {
        const read = vi.spyOn(spreadsheet, 'read').mockResolvedValue([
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
        mockDocument(statement)

        const { user } = renderApp('/documents/2')

        const november = await screen.findByRole('table', { name: 'November' })
        expect(november).toHaveTextContent('Order ORD-1001')
        // StrictMode runs the effect twice: every call has to be for this file.
        expect(read).toHaveBeenCalled()
        for (const call of read.mock.calls)
          expect(call).toEqual(['/samples/november-statement.xlsx'])

        await user.click(screen.getByRole('tab', { name: 'Summary' }))
        expect(await screen.findByRole('table', { name: 'Summary' })).toHaveTextContent('Income')
      })

      it('should show the first 50 rows of a long sheet', async () => {
        const rows = Array.from({ length: 120 }, (_, index) => [`Row ${index + 1}`])
        vi.spyOn(spreadsheet, 'read').mockResolvedValue([
          { name: 'Big', rows: [['Name'], ...rows] },
        ])
        mockDocument(statement)

        renderApp('/documents/2')

        await waitFor(() =>
          expect(screen.getByText('Showing the first 50 of 120 rows.')).toBeVisible(),
        )
        const table = screen.getByRole('table', { name: 'Big' })
        expect(table).toHaveTextContent('Row 50')
        expect(table).not.toHaveTextContent('Row 51')
      })

      it('should offer a download when the spreadsheet cannot be read', async () => {
        vi.spyOn(spreadsheet, 'read').mockRejectedValue(new Error('Corrupt file'))
        mockDocument(statement)

        renderApp('/documents/2')

        await waitFor(() =>
          expect(screen.getByText(/This spreadsheet cannot be read/)).toBeVisible(),
        )
        expect(screen.getByRole('link', { name: 'Download november-statement.xlsx' })).toBeVisible()
      })
    })

    describe('Spreadsheet, with the real reader', () => {
      it('should read an Excel file', async () => {
        serveSample(statement.url)
        mockDocument(statement)

        renderApp('/documents/2')

        const november = await screen.findByRole('table', { name: 'November' })
        expect(november).toHaveTextContent('Order ORD-1001')
        expect(november).toHaveTextContent('2026-11-03')
        expect(screen.getByRole('tab', { name: 'Summary' })).toBeVisible()
      })
    })

    it('should show an image as it is', async () => {
      mockDocument(receipt)

      renderApp('/documents/3')

      expect(await screen.findByRole('img', { name: 'courier-receipt.png' })).toHaveAttribute(
        'src',
        '/samples/courier-receipt.png',
      )
    })

    it('should delete a document after confirming', async () => {
      vi.mocked(PdfViewer).mockImplementation(fakePdfViewer(1))
      mockDocument(contract)
      const deletes = mockDelete(contract)
      mockDocuments([statement])
      const { user } = renderApp('/documents/1')

      await user.click(await screen.findByRole('button', { name: 'Delete' }))
      const dialog = await screen.findByRole('alertdialog')
      expect(dialog).toHaveTextContent('Delete supply-agreement.pdf?')
      await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

      // Sonner fades a toast in: wait until it is shown.
      await waitFor(() => expect(screen.getByText('supply-agreement.pdf deleted')).toBeVisible())
      expect(deletes).toHaveLength(1)
      await waitFor(() =>
        expect(screen.getByRole('heading', { name: 'Documents', level: 1 })).toBeVisible(),
      )
    })

    it('should keep the document when it cannot be deleted', async () => {
      vi.mocked(PdfViewer).mockImplementation(fakePdfViewer(1))
      mockDocument(contract)
      const deletes = mockDelete(contract, 500)
      const { user } = renderApp('/documents/1')

      await user.click(await screen.findByRole('button', { name: 'Delete' }))
      const dialog = await screen.findByRole('alertdialog')
      await user.click(within(dialog).getByRole('button', { name: 'Delete' }))

      await waitFor(() =>
        expect(screen.getByText('Could not delete supply-agreement.pdf')).toBeVisible(),
      )
      expect(deletes).toHaveLength(1)
      expect(screen.getByRole('heading', { name: /supply-agreement\.pdf/ })).toBeVisible()
    })

    it('should say when the document does not exist', async () => {
      mockDocument({ ...contract, id: 99 }, 404)

      renderApp('/documents/99')

      await waitFor(() =>
        expect(screen.getByRole('heading', { name: 'Document not found' })).toBeVisible(),
      )
    })

    it('should show an error when the document cannot be loaded and load it again', async () => {
      vi.mocked(PdfViewer).mockImplementation(fakePdfViewer(1))
      mockDocument(contract, 500)
      const { user } = renderApp('/documents/1')

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not load the document')

      mockDocument(contract)
      await user.click(screen.getByRole('button', { name: 'Retry' }))

      await waitFor(() =>
        expect(screen.getByRole('heading', { name: /supply-agreement\.pdf/ })).toBeVisible(),
      )
    })
  })
})
