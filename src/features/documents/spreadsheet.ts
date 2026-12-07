import readXlsxFile, { type CellValue } from 'read-excel-file/browser'

export type SheetPreview = { name: string; rows: string[][] }

const cellText = (cell: CellValue | null) => {
  if (cell === null) return ''
  if (cell instanceof Date) return cell.toISOString().slice(0, 10)
  return String(cell)
}

/** Downloads an .xlsx file and reads every sheet as rows of text, for a preview. */
const read = async (url: string): Promise<SheetPreview[]> => {
  const response = await fetch(url)
  if (!response.ok) throw new Error(`Could not download ${url}: ${response.status}`)
  const sheets = await readXlsxFile(await response.blob())
  return sheets.map(({ sheet, data }) => ({
    name: sheet,
    rows: data.map((row) => row.map(cellText)),
  }))
}

/**
 * A default export holding an object, not named exports: an ES module's exports cannot be
 * replaced, an object's properties can, so tests stub `spreadsheet.read` with Sinon.
 */
export default { read }
