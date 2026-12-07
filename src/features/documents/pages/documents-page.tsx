import { UploadIcon } from 'lucide-react'
import { useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import { toast } from 'sonner'

import { EmptyState } from '@/components/empty-state'
import { ListPagination } from '@/components/list-pagination'
import { PageHeader } from '@/components/page-header'
import { QueryError } from '@/components/query-error'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { useUser } from '@/features/auth/session'
import { readPage } from '@/lib/list-query'
import { useRequest } from '@/lib/use-request'

import { documentsApi } from '../api'
import { DocumentsTable } from '../components/documents-table'
import { DocumentsToolbar } from '../components/documents-toolbar'
import { UploadDocumentDialog } from '../components/upload-document-dialog'
import { DOCUMENTS_PAGE_SIZE, kindOf } from '../document-rules'
import { readAsDataUrl } from '../read-file'
import { DOCUMENT_KINDS, type DocumentsFilter } from '../types'

// The filter lives in the URL, so a filtered list can be shared, bookmarked and reloaded.
const readFilter = (params: URLSearchParams): DocumentsFilter => {
  const kind = params.get('kind')
  return {
    search: params.get('search') ?? '',
    kind: DOCUMENT_KINDS.find((k) => k === kind) ?? 'all',
    page: readPage(params),
  }
}

export function DocumentsPage() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const user = useUser()
  const [isUploading, setIsUploading] = useState(false)
  const filter = readFilter(params)
  const documents = useRequest(
    (signal) => documentsApi.list(filter, signal),
    [filter.search, filter.kind, filter.page],
    { keepPrevious: true },
  )
  const isFiltered = filter.search !== '' || filter.kind !== 'all'

  const update = (changes: Partial<DocumentsFilter>) => {
    // Any change other than the page itself starts again from page 1.
    const next = { ...filter, page: 1, ...changes }
    const search = new URLSearchParams()
    if (next.search) search.set('search', next.search)
    if (next.kind !== 'all') search.set('kind', next.kind)
    if (next.page > 1) search.set('page', String(next.page))
    setParams(search)
  }

  const upload = async (file: File) => {
    try {
      const document = await documentsApi.upload({
        name: file.name,
        kind: kindOf(file.name)!,
        size: file.size,
        url: await readAsDataUrl(file),
        uploadedBy: user.name,
        uploadedAt: new Date().toISOString(),
      })
      toast.success(`${document.name} uploaded`)
      setIsUploading(false)
      await navigate(`/documents/${document.id}`)
    } catch {
      toast.error(`Could not upload ${file.name}`)
    }
  }

  const page = documents.error ? undefined : documents.data

  return (
    <>
      <PageHeader
        title="Documents"
        description="Contracts, statements and receipts, with a preview."
        actions={
          <Button onClick={() => setIsUploading(true)}>
            <UploadIcon />
            Upload
          </Button>
        }
      />
      <UploadDocumentDialog open={isUploading} onOpenChange={setIsUploading} onUpload={upload} />
      <div className="space-y-4">
        <DocumentsToolbar filter={filter} onChange={update} />
        {documents.isLoading && !documents.data && (
          <Skeleton aria-label="Loading documents" className="h-64" />
        )}
        {!!documents.error && (
          <QueryError title="Could not load documents" onRetry={documents.reload} />
        )}
        {page?.total === 0 && (
          <EmptyState
            title={isFiltered ? 'No documents match your filters' : 'No documents yet'}
            action={
              isFiltered && (
                <Button variant="link" onClick={() => setParams(new URLSearchParams())}>
                  Clear filters
                </Button>
              )
            }
          />
        )}
        {page && page.total > 0 && (
          <>
            <DocumentsTable documents={page.items} />
            <ListPagination
              page={filter.page}
              pageSize={DOCUMENTS_PAGE_SIZE}
              total={page.total}
              noun="documents"
              onPageChange={(next) => update({ page: next })}
            />
          </>
        )}
      </div>
    </>
  )
}
