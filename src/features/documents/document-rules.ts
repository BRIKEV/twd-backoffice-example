import type { DocumentKind } from './types'

export const DOCUMENTS_PAGE_SIZE = 10

/** Uploads are kept as data URLs in the demo API, so they stay small. */
export const MAX_UPLOAD_SIZE = 2 * 1024 * 1024

export const kindLabel: Record<DocumentKind, string> = {
  pdf: 'PDF',
  spreadsheet: 'Spreadsheet',
  image: 'Image',
}

const kindByExtension: Record<string, DocumentKind> = {
  pdf: 'pdf',
  xlsx: 'spreadsheet',
  png: 'image',
  jpg: 'image',
  jpeg: 'image',
  webp: 'image',
}

/** The kind of a file from its name, or undefined when the back office cannot preview it. */
export const kindOf = (fileName: string): DocumentKind | undefined =>
  kindByExtension[fileName.split('.').pop()?.toLowerCase() ?? '']

export const formatBytes = (bytes: number) => {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`
  return `${(bytes / 1024 / 1024).toFixed(1)} MB`
}

/** Why a file cannot be uploaded, or undefined when it can. */
export const uploadError = (file: Pick<File, 'name' | 'size'>) => {
  if (!kindOf(file.name)) return 'Upload a PDF, an Excel file (.xlsx) or an image'
  if (file.size > MAX_UPLOAD_SIZE) return `Files can be up to ${formatBytes(MAX_UPLOAD_SIZE)}`
  if (file.size === 0) return 'This file is empty'
  return undefined
}
