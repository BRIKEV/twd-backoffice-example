import { type Page } from '@playwright/test'

import { expect, test } from '../support/test'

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

const PDF_BYTES = '%PDF-1.4 a small contract'

const openUpload = async (page: Page) => {
  await page.getByRole('button', { name: 'Upload' }).click()
  const dialog = page.getByRole('dialog', { name: 'Upload a document' })
  await expect(dialog).toBeVisible()
  return dialog
}

// setInputFiles ignores the input's accept attribute, like TWD's `applyAccept: false`: the
// browser's file picker can be told to show every file, so the form has to refuse the ones it
// cannot preview by itself.
const chooseFile = (page: Page, file: { name: string; mimeType: string; buffer: Buffer }) =>
  page.getByRole('dialog').getByLabel('File').setInputFiles(file)

test.describe('Documents', () => {
  test.describe('List', () => {
    test.beforeEach(async ({ page }) => {
      await signInAs(page, users.admin)
    })

    test('should list documents with their type, size and uploader', async ({ page }) => {
      await mockDocuments(page, [statement, receipt, contract], { url: LIST_URL })
      await page.goto('/documents')

      const row = page.getByRole('row', { name: /november-statement\.xlsx/ })
      await expect(row).toContainText('Spreadsheet')
      await expect(row).toContainText('5.4 KB')
      await expect(row).toContainText('Lena Vogel')
      await expect(row).toContainText('01 Dec 2026')
      await expect(page.getByRole('link', { name: 'courier-receipt.png' })).toHaveAttribute(
        'href',
        '/documents/3',
      )
    })

    test('should filter by type', async ({ page }) => {
      await mockDocuments(page, [statement, receipt, contract])
      await page.goto('/documents')
      await expect(page.getByRole('row', { name: /courier-receipt\.png/ })).toBeVisible()

      await mockDocuments(page, [contract], { url: `${LIST_URL}&kind=pdf` })
      await page.getByRole('combobox', { name: 'Filter by type' }).click()
      await page.getByRole('option', { name: 'PDF' }).click()

      await expect(page.getByRole('row', { name: /supply-agreement\.pdf/ })).toBeVisible()
      await expect(page).toHaveURL(/\/documents\?kind=pdf/)
    })

    test('should search by name', async ({ page }) => {
      await mockDocuments(page, [statement, receipt, contract])
      await page.goto('/documents')
      await expect(page.getByRole('row', { name: /courier-receipt\.png/ })).toBeVisible()

      await mockDocuments(page, [], { url: `${LIST_URL}&q=lease` })
      await page.getByLabel('Search documents').fill('lease')
      await page.getByRole('button', { name: 'Search' }).click()

      await expect(page.getByText('No documents match your filters')).toBeVisible()
      await expect(page).toHaveURL(/\/documents\?search=lease/)

      await mockDocuments(page, [contract], { url: LIST_URL })
      await page.getByRole('button', { name: 'Clear filters' }).click()
      await expect(page.getByRole('row', { name: /supply-agreement\.pdf/ })).toBeVisible()
    })

    test('should move between pages', async ({ page }) => {
      await mockDocuments(page, [contract], { url: LIST_URL, total: 12 })
      await page.goto('/documents')
      await expect(page.getByText('Page 1 of 2')).toBeVisible()

      await mockDocuments(page, [receipt], { url: '/api/documents?_page=2&_limit=10', total: 12 })
      await page.getByRole('button', { name: 'Next' }).click()

      await expect(page.getByText('Showing 11–12 of 12 documents')).toBeVisible()
      await expect(page.getByRole('row', { name: /courier-receipt\.png/ })).toBeVisible()
      await expect(page).toHaveURL(/\/documents\?page=2/)
    })

    test('should say there are no documents yet', async ({ page }) => {
      await mockDocuments(page, [])
      await page.goto('/documents')

      await expect(page.getByText('No documents yet')).toBeVisible()
    })

    test('should show an error when the documents cannot be loaded and load them again', async ({
      page,
    }) => {
      await mockDocuments(page, [], { status: 500 })
      await page.goto('/documents')

      await expect(page.getByRole('alert')).toContainText('Could not load documents')

      await mockDocuments(page, [contract])
      await page.getByRole('button', { name: 'Retry' }).click()
      await expect(page.getByRole('row', { name: /supply-agreement\.pdf/ })).toBeVisible()
    })

    test.describe('Upload', () => {
      test('should upload a file and open it', async ({ page }) => {
        const uploaded = {
          ...contract,
          id: 13,
          name: 'nordic-contract.pdf',
          size: PDF_BYTES.length,
        }
        // TWD swaps the PDF viewer for a stub here; the real one opens the sample PDF at
        // contract.url, which the dev server serves, and the test does not look at it.
        await mockDocuments(page, [])
        const calls = await mockUpload(page, uploaded)
        await mockDocument(page, uploaded)
        await page.goto('/documents')

        const dialog = await openUpload(page)
        await chooseFile(page, {
          name: 'nordic-contract.pdf',
          mimeType: 'application/pdf',
          buffer: Buffer.from(PDF_BYTES),
        })
        await expect(dialog).toContainText(`nordic-contract.pdf · ${PDF_BYTES.length} B`)
        await dialog.getByRole('button', { name: 'Upload' }).click()

        await expect.poll(() => calls.length).toBe(1)
        const body = calls[0].postDataJSON()
        expect(body.name).toBe('nordic-contract.pdf')
        expect(body.kind).toBe('pdf')
        expect(body.size).toBe(PDF_BYTES.length)
        expect(body.uploadedBy).toBe('Ana Torres')
        expect(body.url).toBe(
          `data:application/pdf;base64,${Buffer.from(PDF_BYTES).toString('base64')}`,
        )
        await expect(page.getByText('nordic-contract.pdf uploaded')).toBeVisible()
        await expect(page.getByRole('heading', { name: /nordic-contract\.pdf/ })).toBeVisible()
        await expect(page).toHaveURL(/\/documents\/13/)
      })

      test('should refuse a file it cannot preview', async ({ page }) => {
        await mockDocuments(page, [])
        const calls = await mockUpload(page, contract)
        await page.goto('/documents')

        const dialog = await openUpload(page)
        await chooseFile(page, { name: 'notes.docx', mimeType: '', buffer: Buffer.from('hello') })
        await dialog.getByRole('button', { name: 'Upload' }).click()

        await expect(dialog).toContainText('Upload a PDF, an Excel file (.xlsx) or an image')
        expect(calls).toHaveLength(0)
      })

      test('should refuse a file over 2 MB', async ({ page }) => {
        await mockDocuments(page, [])
        const calls = await mockUpload(page, contract)
        await page.goto('/documents')

        const dialog = await openUpload(page)
        await chooseFile(page, {
          name: 'scan.pdf',
          mimeType: '',
          buffer: Buffer.alloc(2 * 1024 * 1024 + 1),
        })
        await dialog.getByRole('button', { name: 'Upload' }).click()

        await expect(dialog).toContainText('Files can be up to 2.0 MB')
        expect(calls).toHaveLength(0)
      })

      test('should ask for a file before uploading', async ({ page }) => {
        await mockDocuments(page, [])
        await page.goto('/documents')

        const dialog = await openUpload(page)
        await dialog.getByRole('button', { name: 'Upload' }).click()

        await expect(dialog).toContainText('Choose a file')
      })

      test('should keep the dialog open when the upload fails', async ({ page }) => {
        await mockDocuments(page, [])
        const calls = await mockUpload(page, contract, 500)
        await page.goto('/documents')

        const dialog = await openUpload(page)
        await chooseFile(page, {
          name: 'broken-upload.pdf',
          mimeType: 'application/pdf',
          buffer: Buffer.from(PDF_BYTES),
        })
        await dialog.getByRole('button', { name: 'Upload' }).click()

        await expect.poll(() => calls.length).toBe(1)
        await expect(page.getByText('Could not upload broken-upload.pdf')).toBeVisible()
        await expect(dialog).toBeVisible()
      })
    })
  })
})
