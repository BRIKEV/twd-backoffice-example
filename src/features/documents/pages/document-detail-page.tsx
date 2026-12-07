import { DownloadIcon, Trash2Icon } from 'lucide-react'
import { useState } from 'react'
import { useNavigate } from 'react-router'
import { toast } from 'sonner'

import { ConfirmAction } from '@/components/confirm-action'
import { NotFound } from '@/components/not-found'
import { PageHeader } from '@/components/page-header'
import { QueryError } from '@/components/query-error'
import { Badge } from '@/components/ui/badge'
import { Button } from '@/components/ui/button'
import { Skeleton } from '@/components/ui/skeleton'
import { formatDateTime } from '@/lib/format'
import { isNotFound } from '@/lib/http'
import { useRequest } from '@/lib/use-request'

import { documentsApi } from '../api'
import { DocumentPreview } from '../components/document-preview'
import { formatBytes, kindLabel } from '../document-rules'
import { useDocumentId } from '../use-document-id'

export function DocumentDetailPage() {
  const id = useDocumentId()
  const navigate = useNavigate()
  const document = useRequest((signal) => documentsApi.get(id, signal), [id])
  const [pages, setPages] = useState<number>()
  const [isDeleting, setIsDeleting] = useState(false)

  if (document.error) {
    if (isNotFound(document.error)) {
      return <NotFound thing="Document" backTo="/documents" backLabel="Back to documents" />
    }
    return <QueryError title="Could not load the document" onRetry={document.reload} />
  }

  if (!document.data) return <Skeleton aria-label="Loading the document" className="h-96" />

  const current = document.data

  const remove = async () => {
    setIsDeleting(true)
    try {
      await documentsApi.remove(id)
      toast.success(`${current.name} deleted`)
      await navigate('/documents')
    } catch {
      toast.error(`Could not delete ${current.name}`)
      setIsDeleting(false)
    }
  }

  const details = [
    formatBytes(current.size),
    pages !== undefined && `${pages} ${pages === 1 ? 'page' : 'pages'}`,
    `Uploaded by ${current.uploadedBy} on ${formatDateTime(current.uploadedAt)}`,
  ].filter(Boolean)

  return (
    <>
      <PageHeader
        title={
          <>
            {current.name}
            <Badge variant="outline">{kindLabel[current.kind]}</Badge>
          </>
        }
        description={details.join(' · ')}
        actions={
          <>
            <Button variant="outline" asChild>
              <a href={current.url} download={current.name}>
                <DownloadIcon />
                Download
              </a>
            </Button>
            <ConfirmAction
              trigger={
                <Button variant="destructive" disabled={isDeleting}>
                  <Trash2Icon />
                  Delete
                </Button>
              }
              title={`Delete ${current.name}?`}
              description="The file will be gone for everyone. This cannot be undone."
              confirmLabel="Delete"
              onConfirm={remove}
            />
          </>
        }
      />
      <DocumentPreview key={current.id} document={current} onPages={setPages} />
    </>
  )
}
