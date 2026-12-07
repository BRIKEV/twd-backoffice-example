import { useState, type FormEvent } from 'react'

import { Button } from '@/components/ui/button'
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog'
import { Field, FieldDescription, FieldError, FieldLabel } from '@/components/ui/field'
import { Input } from '@/components/ui/input'

import { formatBytes, MAX_UPLOAD_SIZE, uploadError } from '../document-rules'

type UploadDocumentDialogProps = {
  open: boolean
  onOpenChange: (open: boolean) => void
  onUpload: (file: File) => Promise<unknown>
}

export function UploadDocumentDialog({ open, onOpenChange, onUpload }: UploadDocumentDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Upload a document</DialogTitle>
          <DialogDescription>
            PDF, Excel (.xlsx) or an image, up to {formatBytes(MAX_UPLOAD_SIZE)}.
          </DialogDescription>
        </DialogHeader>
        {/* Mounted only while open, so it starts empty every time. */}
        {open && <UploadForm onUpload={onUpload} />}
      </DialogContent>
    </Dialog>
  )
}

function UploadForm({ onUpload }: Pick<UploadDocumentDialogProps, 'onUpload'>) {
  const [file, setFile] = useState<File>()
  const [error, setError] = useState<string>()
  const [isUploading, setIsUploading] = useState(false)

  const choose = (chosen: File | undefined) => {
    setFile(chosen)
    setError(chosen && uploadError(chosen))
  }

  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (!file) return setError('Choose a file')
    if (error) return
    setIsUploading(true)
    try {
      await onUpload(file)
    } finally {
      setIsUploading(false)
    }
  }

  return (
    <form onSubmit={submit} className="space-y-4" noValidate>
      <Field data-invalid={!!error}>
        <FieldLabel htmlFor="document-file">File</FieldLabel>
        <Input
          id="document-file"
          type="file"
          accept=".pdf,.xlsx,.png,.jpg,.jpeg,.webp"
          aria-invalid={!!error}
          onChange={(event) => choose(event.target.files?.[0])}
        />
        {file && !error && (
          <FieldDescription>
            {file.name} · {formatBytes(file.size)}
          </FieldDescription>
        )}
        {error && <FieldError>{error}</FieldError>}
      </Field>
      <DialogFooter>
        <DialogClose asChild>
          <Button type="button" variant="outline">
            Cancel
          </Button>
        </DialogClose>
        <Button type="submit" disabled={isUploading}>
          {isUploading ? 'Uploading…' : 'Upload'}
        </Button>
      </DialogFooter>
    </form>
  )
}
