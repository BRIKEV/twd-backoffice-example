import { screen, waitFor, within } from '@testing-library/react'
import userEvent, { type UserEvent } from '@testing-library/user-event'
import { beforeEach, describe, expect, it, vi } from 'vite-plus/test'

import { PdfViewer } from '@/features/documents/components/pdf-viewer'
import type { StoredDocument } from '@/features/documents/types'

import { currentUrl, renderApp } from '../support/render'
import { signInAs, users } from '../support/session'
import {
  contract,
  LIST_URL,
  mockDocument,
  mockDocuments,
  mockUpload,
  receipt,
  statement,
} from './documents.mocks'

// The PDF viewer stays real unless a test swaps it with `mockImplementation`.
vi.mock('@/features/documents/components/pdf-viewer', async (importOriginal) => {
  const actual = await importOriginal<typeof import('@/features/documents/components/pdf-viewer')>()
  return { ...actual, PdfViewer: vi.fn(actual.PdfViewer) }
})

const PDF_BYTES = '%PDF-1.4 a small contract'

const openUpload = async (user: UserEvent) => {
  await user.click(await screen.findByRole('button', { name: 'Upload' }))
  return screen.findByRole('dialog', { name: 'Upload a document' })
}

const chooseFile = (dialog: HTMLElement, file: File) =>
  // applyAccept off: the browser's file picker can be told to show every file, so the form
  // has to refuse the ones it cannot preview by itself.
  userEvent.upload(within(dialog).getByLabelText('File'), file, { applyAccept: false })

describe('Documents', () => {
  describe('List', () => {
    beforeEach(async () => {
      vi.mocked(PdfViewer).mockReset()
      await signInAs(users.admin)
    })

    it('should list documents with their type, size and uploader', async () => {
      mockDocuments([statement, receipt, contract], { url: LIST_URL })
      renderApp('/documents')

      const row = await screen.findByRole('row', { name: /november-statement\.xlsx/ })
      expect(row).toHaveTextContent('Spreadsheet')
      expect(row).toHaveTextContent('5.4 KB')
      expect(row).toHaveTextContent('Lena Vogel')
      expect(row).toHaveTextContent('01 Dec 2026')
      expect(screen.getByRole('link', { name: 'courier-receipt.png' })).toHaveAttribute(
        'href',
        '/documents/3',
      )
    })

    it('should filter by type', async () => {
      mockDocuments([statement, receipt, contract])
      const { router, user } = renderApp('/documents')
      await waitFor(() =>
        expect(screen.getByRole('row', { name: /courier-receipt\.png/ })).toBeVisible(),
      )

      mockDocuments([contract], { url: `${LIST_URL}&kind=pdf` })
      await user.click(screen.getByRole('combobox', { name: 'Filter by type' }))
      await user.click(await screen.findByRole('option', { name: 'PDF' }))

      await waitFor(() =>
        expect(screen.queryByRole('row', { name: /courier-receipt\.png/ })).toBeNull(),
      )
      expect(screen.getByRole('row', { name: /supply-agreement\.pdf/ })).toBeVisible()
      expect(currentUrl(router)).toBe('/documents?kind=pdf')
    })

    it('should search by name', async () => {
      mockDocuments([statement, receipt, contract])
      const { router, user } = renderApp('/documents')
      await waitFor(() =>
        expect(screen.getByRole('row', { name: /supply-agreement\.pdf/ })).toBeVisible(),
      )

      mockDocuments([], { url: `${LIST_URL}&q=lease` })
      await user.type(screen.getByLabelText('Search documents'), 'lease')
      await user.click(screen.getByRole('button', { name: 'Search' }))

      await waitFor(() => expect(screen.getByText('No documents match your filters')).toBeVisible())
      expect(currentUrl(router)).toBe('/documents?search=lease')

      mockDocuments([contract], { url: LIST_URL })
      await user.click(screen.getByRole('button', { name: 'Clear filters' }))
      await waitFor(() =>
        expect(screen.getByRole('row', { name: /supply-agreement\.pdf/ })).toBeVisible(),
      )
    })

    it('should move between pages', async () => {
      mockDocuments([contract], { url: LIST_URL, total: 12 })
      const { router, user } = renderApp('/documents')
      await waitFor(() => expect(screen.getByText('Page 1 of 2')).toBeVisible())

      mockDocuments([receipt], { url: '/api/documents?_page=2&_limit=10', total: 12 })
      await user.click(screen.getByRole('button', { name: 'Next' }))

      await waitFor(() => expect(screen.getByText('Showing 11–12 of 12 documents')).toBeVisible())
      await waitFor(() =>
        expect(screen.getByRole('row', { name: /courier-receipt\.png/ })).toBeVisible(),
      )
      expect(currentUrl(router)).toBe('/documents?page=2')
    })

    it('should say there are no documents yet', async () => {
      mockDocuments([])
      renderApp('/documents')

      await waitFor(() => expect(screen.getByText('No documents yet')).toBeVisible())
    })

    it('should show an error when the documents cannot be loaded and load them again', async () => {
      mockDocuments([], { status: 500 })
      const { user } = renderApp('/documents')

      expect(await screen.findByRole('alert')).toHaveTextContent('Could not load documents')

      mockDocuments([contract])
      await user.click(screen.getByRole('button', { name: 'Retry' }))
      await waitFor(() =>
        expect(screen.getByRole('row', { name: /supply-agreement\.pdf/ })).toBeVisible(),
      )
    })

    describe('Upload', () => {
      it('should upload a file and open it', async () => {
        const uploaded: StoredDocument = {
          ...contract,
          id: 13,
          name: 'nordic-contract.pdf',
          size: PDF_BYTES.length,
        }
        vi.mocked(PdfViewer).mockImplementation(() => <p>Fake viewer</p>)
        mockDocuments([])
        const uploads = mockUpload(uploaded)
        mockDocument(uploaded)
        const { router, user } = renderApp('/documents')

        const dialog = await openUpload(user)
        await chooseFile(
          dialog,
          new File([PDF_BYTES], 'nordic-contract.pdf', { type: 'application/pdf' }),
        )
        expect(dialog).toHaveTextContent(`nordic-contract.pdf · ${PDF_BYTES.length} B`)
        await user.click(within(dialog).getByRole('button', { name: 'Upload' }))

        // Sonner fades a toast in: wait until it is shown.
        await waitFor(() => expect(screen.getByText('nordic-contract.pdf uploaded')).toBeVisible())
        expect(uploads).toHaveLength(1)
        expect(uploads[0].body).toMatchObject({
          name: 'nordic-contract.pdf',
          kind: 'pdf',
          size: PDF_BYTES.length,
          uploadedBy: 'Ana Torres',
          url: `data:application/pdf;base64,${btoa(PDF_BYTES)}`,
        })
        await waitFor(() =>
          expect(screen.getByRole('heading', { name: /nordic-contract\.pdf/ })).toBeVisible(),
        )
        expect(currentUrl(router)).toBe('/documents/13')
      })

      it('should refuse a file it cannot preview', async () => {
        mockDocuments([])
        const uploads = mockUpload(contract)
        const { user } = renderApp('/documents')

        const dialog = await openUpload(user)
        await chooseFile(dialog, new File(['hello'], 'notes.docx'))
        await user.click(within(dialog).getByRole('button', { name: 'Upload' }))

        await waitFor(() =>
          expect(
            within(dialog).getByText('Upload a PDF, an Excel file (.xlsx) or an image'),
          ).toBeVisible(),
        )
        expect(uploads).toHaveLength(0)
      })

      it('should refuse a file over 2 MB', async () => {
        mockDocuments([])
        const uploads = mockUpload(contract)
        const { user } = renderApp('/documents')

        const dialog = await openUpload(user)
        await chooseFile(dialog, new File([new Uint8Array(2 * 1024 * 1024 + 1)], 'scan.pdf'))
        await user.click(within(dialog).getByRole('button', { name: 'Upload' }))

        await waitFor(() =>
          expect(within(dialog).getByText('Files can be up to 2.0 MB')).toBeVisible(),
        )
        expect(uploads).toHaveLength(0)
      })

      it('should ask for a file before uploading', async () => {
        mockDocuments([])
        const { user } = renderApp('/documents')

        const dialog = await openUpload(user)
        await user.click(within(dialog).getByRole('button', { name: 'Upload' }))

        await waitFor(() => expect(within(dialog).getByText('Choose a file')).toBeVisible())
      })

      it('should keep the dialog open when the upload fails', async () => {
        mockDocuments([])
        const uploads = mockUpload(contract, 500)
        const { user } = renderApp('/documents')

        const dialog = await openUpload(user)
        await chooseFile(
          dialog,
          new File([PDF_BYTES], 'broken-upload.pdf', { type: 'application/pdf' }),
        )
        await user.click(within(dialog).getByRole('button', { name: 'Upload' }))

        await waitFor(() =>
          expect(screen.getByText('Could not upload broken-upload.pdf')).toBeVisible(),
        )
        expect(uploads).toHaveLength(1)
        expect(dialog).toBeVisible()
      })
    })
  })
})
