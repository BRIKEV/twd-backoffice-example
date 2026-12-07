import { getPage, http } from '@/lib/http'
import { listQuery } from '@/lib/list-query'

import { DOCUMENTS_PAGE_SIZE } from './document-rules'
import type { DocumentInput, DocumentsFilter, StoredDocument } from './types'

export const documentsApi = {
  list: ({ search, kind, page }: DocumentsFilter, signal?: AbortSignal) =>
    getPage<StoredDocument>(
      `/documents?${listQuery({
        page,
        limit: DOCUMENTS_PAGE_SIZE,
        sort: 'uploadedAt',
        order: 'desc',
        search,
        filters: { kind },
      })}`,
      signal,
    ),
  get: async (id: number, signal?: AbortSignal) =>
    (await http.get<StoredDocument>(`/documents/${id}`, { signal })).data,
  upload: async (input: DocumentInput) =>
    (await http.post<StoredDocument>('/documents', input)).data,
  remove: async (id: number) => {
    await http.delete(`/documents/${id}`)
  },
}
