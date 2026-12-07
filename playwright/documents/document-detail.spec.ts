import { type Page } from '@playwright/test'

import { expect, test } from '../support/test'

import { signInAs, users } from '../support/session'
import {
  contract,
  fixtureFile,
  mockDelete,
  mockDocument,
  mockDocuments,
  receipt,
  serveFile,
  statement,
} from './documents.mocks'

// TWD swaps the PdfViewer component (twd.mockComponent) and stubs spreadsheet.read (Sinon).
// Playwright cannot reach inside the running app, so these tests control the file the real
// viewer or reader downloads instead: generated PDFs and .xlsx files in ./fixtures, or bytes
// that are not a valid file, served with page.route for the document's /samples/… URL.
const servePdf = (page: Page, file: string) =>
  serveFile(page, contract.url, file.endsWith('.pdf') ? fixtureFile(file) : file)

const serveSpreadsheet = (page: Page, file: string) =>
  serveFile(page, statement.url, file.endsWith('.xlsx') ? fixtureFile(file) : file)

test.describe('Documents', () => {
  test.describe('Detail', () => {
    test.beforeEach(async ({ page }) => {
      await signInAs(page, users.admin)
    })

    test.describe('PDF, with the viewer mocked', () => {
      test('should show how many pages the viewer found', async ({ page }) => {
        const downloads = await servePdf(page, 'twelve-pages.pdf')
        await mockDocument(page, contract)

        await page.goto('/documents/1')

        await expect(page.getByRole('img', { name: 'Page 1 of 12' })).toBeVisible()
        expect(downloads.every((url) => url === '/samples/supply-agreement.pdf')).toBe(true)
        expect(downloads.length).toBeGreaterThan(0)
        await expect(page.getByText(/1\.5 KB · 12 pages · Uploaded by Ana Torres/)).toBeVisible()
      })

      test('should offer a download when the PDF cannot be shown', async ({ page }) => {
        await servePdf(page, 'this is not a PDF')
        await mockDocument(page, contract)

        await page.goto('/documents/1')

        await expect(page.getByText(/This PDF cannot be shown/)).toBeVisible()
        const download = page.getByRole('link', { name: 'Download supply-agreement.pdf' })
        await expect(download).toHaveAttribute('href', '/samples/supply-agreement.pdf')
        await expect(download).toHaveAttribute('download', 'supply-agreement.pdf')
      })
    })

    test.describe('PDF, with the real viewer', () => {
      test('should render the pages of the PDF with pdf.js', async ({ page }) => {
        await mockDocument(page, contract)

        await page.goto('/documents/1')

        await expect(page.getByRole('img', { name: 'Page 1 of 3' })).toBeVisible()
        await expect(page.getByText(/3 pages/)).toBeVisible()
        await expect(page.getByRole('button', { name: 'Previous page' })).toBeDisabled()

        await page.getByRole('button', { name: 'Next page' }).click()
        await expect(page.getByRole('img', { name: 'Page 2 of 3' })).toBeVisible()
      })
    })

    test.describe('Spreadsheet, with the reader stubbed', () => {
      test('should preview every sheet', async ({ page }) => {
        const downloads = await serveSpreadsheet(page, 'two-sheets.xlsx')
        await mockDocument(page, statement)

        await page.goto('/documents/2')

        await expect(page.getByRole('table', { name: 'November' })).toContainText('Order ORD-1001')
        expect(downloads.length).toBeGreaterThan(0)
        expect(downloads.every((url) => url === '/samples/november-statement.xlsx')).toBe(true)

        await page.getByRole('tab', { name: 'Summary' }).click()
        await expect(page.getByRole('table', { name: 'Summary' })).toContainText('Income')
      })

      test('should show the first 50 rows of a long sheet', async ({ page }) => {
        await serveSpreadsheet(page, 'long-sheet.xlsx')
        await mockDocument(page, statement)

        await page.goto('/documents/2')

        await expect(page.getByText('Showing the first 50 of 120 rows.')).toBeVisible()
        const table = page.getByRole('table', { name: 'Big' })
        await expect(table).toContainText('Row 50')
        await expect(table).not.toContainText('Row 51')
      })

      test('should offer a download when the spreadsheet cannot be read', async ({ page }) => {
        await serveSpreadsheet(page, 'Corrupt file')
        await mockDocument(page, statement)

        await page.goto('/documents/2')

        await expect(page.getByText(/This spreadsheet cannot be read/)).toBeVisible()
        await expect(
          page.getByRole('link', { name: 'Download november-statement.xlsx' }),
        ).toBeVisible()
      })
    })

    test.describe('Spreadsheet, with the real reader', () => {
      test('should read an Excel file', async ({ page }) => {
        await mockDocument(page, statement)

        await page.goto('/documents/2')

        const november = page.getByRole('table', { name: 'November' })
        await expect(november).toContainText('Order ORD-1001')
        await expect(november).toContainText('2026-11-03')
        await expect(page.getByRole('tab', { name: 'Summary' })).toBeVisible()
      })
    })

    test('should show an image as it is', async ({ page }) => {
      await mockDocument(page, receipt)

      await page.goto('/documents/3')

      await expect(page.getByRole('img', { name: 'courier-receipt.png' })).toHaveAttribute(
        'src',
        '/samples/courier-receipt.png',
      )
    })

    test('should delete a document after confirming', async ({ page }) => {
      await servePdf(page, 'one-page.pdf')
      await mockDocument(page, contract)
      const calls = await mockDelete(page, contract)
      await mockDocuments(page, [statement])
      await page.goto('/documents/1')

      await page.getByRole('button', { name: 'Delete' }).click()
      const dialog = page.getByRole('alertdialog')
      await expect(dialog).toContainText('Delete supply-agreement.pdf?')
      await dialog.getByRole('button', { name: 'Delete' }).click()

      await expect.poll(() => calls.length).toBe(1)
      await expect(page.getByText('supply-agreement.pdf deleted')).toBeVisible()
      await expect(page.getByRole('heading', { name: 'Documents', level: 1 })).toBeVisible()
    })

    test('should keep the document when it cannot be deleted', async ({ page }) => {
      await servePdf(page, 'one-page.pdf')
      await mockDocument(page, contract)
      const calls = await mockDelete(page, contract, 500)
      await page.goto('/documents/1')

      await page.getByRole('button', { name: 'Delete' }).click()
      await page.getByRole('alertdialog').getByRole('button', { name: 'Delete' }).click()

      await expect.poll(() => calls.length).toBe(1)
      await expect(page.getByText('Could not delete supply-agreement.pdf')).toBeVisible()
      await expect(page.getByRole('heading', { name: /supply-agreement\.pdf/ })).toBeVisible()
    })

    test('should say when the document does not exist', async ({ page }) => {
      await mockDocument(page, { ...contract, id: 99 }, 404)

      await page.goto('/documents/99')

      await expect(page.getByRole('heading', { name: 'Document not found' })).toBeVisible()
    })

    test('should show an error when the document cannot be loaded and load it again', async ({
      page,
    }) => {
      await servePdf(page, 'one-page.pdf')
      await mockDocument(page, contract, 500)
      await page.goto('/documents/1')

      await expect(page.getByRole('alert')).toContainText('Could not load the document')

      await mockDocument(page, contract)
      await page.getByRole('button', { name: 'Retry' }).click()

      await expect(page.getByRole('heading', { name: /supply-agreement\.pdf/ })).toBeVisible()
    })
  })
})
