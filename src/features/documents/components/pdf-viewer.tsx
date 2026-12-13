import { ChevronLeftIcon, ChevronRightIcon } from 'lucide-react'
import * as pdfjs from 'pdfjs-dist'
import workerUrl from 'pdfjs-dist/build/pdf.worker.min.mjs?url'
import { useEffect, useEffectEvent, useRef, useState } from 'react'

import { Button } from '@/components/ui/button'

pdfjs.GlobalWorkerOptions.workerSrc = workerUrl

export type PdfViewerProps = {
  url: string
  /** Called with the number of pages once the file is open. */
  onLoad?: (pages: number) => void
  onError?: () => void
}

/** Renders a PDF one page at a time on a canvas, with pdf.js. */
export function PdfViewer({ url, onLoad, onError }: PdfViewerProps) {
  const canvas = useRef<HTMLCanvasElement>(null)
  const [pdf, setPdf] = useState<pdfjs.PDFDocumentProxy>()
  const [page, setPage] = useState(1)
  const loaded = useEffectEvent((pages: number) => onLoad?.(pages))
  const failed = useEffectEvent(() => onError?.())

  useEffect(() => {
    // Destroying the task rejects its promise: that is not a broken file, so a cancelled load
    // reports nothing.
    let cancelled = false
    const task = pdfjs.getDocument({ url })
    task.promise.then(
      (document) => {
        if (cancelled) return
        setPdf(document)
        setPage(1)
        loaded(document.numPages)
      },
      () => {
        if (!cancelled) failed()
      },
    )
    return () => {
      cancelled = true
      void task.destroy()
    }
  }, [url])

  useEffect(() => {
    if (!pdf || !canvas.current) return
    let cancelled = false
    const target = canvas.current
    let render: ReturnType<pdfjs.PDFPageProxy['render']> | undefined
    // Unmounting destroys the document, which rejects a page request still on its way ("Transport
    // destroyed"): like a cancelled render, that is not an error to report.
    pdf.getPage(page).then(
      (current) => {
        if (cancelled) return
        const viewport = current.getViewport({ scale: 1.25 })
        target.width = viewport.width
        target.height = viewport.height
        render = current.render({ canvas: target, viewport })
        render.promise.catch(() => {})
      },
      () => {},
    )
    return () => {
      cancelled = true
      render?.cancel()
    }
  }, [pdf, page])

  const pages = pdf?.numPages ?? 0

  return (
    <div className="space-y-3">
      <div className="overflow-auto rounded-md border bg-muted/40 p-4">
        <canvas
          ref={canvas}
          role="img"
          aria-label={pdf ? `Page ${page} of ${pages}` : 'Opening the PDF'}
          className="mx-auto bg-white shadow"
        />
      </div>
      {pages > 1 && (
        <div className="flex items-center justify-center gap-3">
          <Button
            variant="outline"
            size="sm"
            disabled={page === 1}
            onClick={() => setPage(page - 1)}
          >
            <ChevronLeftIcon />
            Previous page
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {page} of {pages}
          </span>
          <Button
            variant="outline"
            size="sm"
            disabled={page === pages}
            onClick={() => setPage(page + 1)}
          >
            Next page
            <ChevronRightIcon />
          </Button>
        </div>
      )}
    </div>
  )
}
