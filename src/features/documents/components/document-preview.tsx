import { useState } from 'react'
import { MockedComponent } from 'twd-js/ui'

import type { StoredDocument } from '../types'
import { PdfViewer } from './pdf-viewer'
import { PreviewUnavailable } from './preview-unavailable'
import { SpreadsheetPreview } from './spreadsheet-preview'

type DocumentPreviewProps = {
  document: StoredDocument
  onPages: (pages: number) => void
}

export function DocumentPreview({ document, onPages }: DocumentPreviewProps) {
  const [pdfFailed, setPdfFailed] = useState(false)

  if (document.kind === 'image') {
    return (
      <img
        src={document.url}
        alt={document.name}
        className="max-h-[70vh] rounded-md border object-contain"
      />
    )
  }

  if (document.kind === 'spreadsheet') {
    return <SpreadsheetPreview url={document.url} name={document.name} />
  }

  if (pdfFailed) {
    return (
      <PreviewUnavailable
        message="This PDF cannot be shown."
        url={document.url}
        name={document.name}
      />
    )
  }

  // pdf.js draws on a canvas from a worker: tests swap the viewer for a stub with
  // twd.mockComponent('PdfViewer', …) and drive its callbacks.
  return (
    <MockedComponent name="PdfViewer">
      <PdfViewer url={document.url} onLoad={onPages} onError={() => setPdfFailed(true)} />
    </MockedComponent>
  )
}
