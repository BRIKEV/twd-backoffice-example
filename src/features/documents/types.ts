export const DOCUMENT_KINDS = ['pdf', 'spreadsheet', 'image'] as const

export type DocumentKind = (typeof DOCUMENT_KINDS)[number]

/** A file kept in the back office: contracts, statements, receipts, photos. */
export type StoredDocument = {
  id: number
  name: string
  kind: DocumentKind
  /** In bytes. */
  size: number
  /** Where the file is served from: a path, or a data URL for an uploaded file. */
  url: string
  uploadedBy: string
  uploadedAt: string
}

export type DocumentInput = Omit<StoredDocument, 'id'>

export type DocumentsFilter = {
  search: string
  kind: DocumentKind | 'all'
  page: number
}
