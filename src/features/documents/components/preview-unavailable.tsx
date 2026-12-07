import { FileWarningIcon } from 'lucide-react'

import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert'
import { Button } from '@/components/ui/button'

type PreviewUnavailableProps = { message: string; url: string; name: string }

export function PreviewUnavailable({ message, url, name }: PreviewUnavailableProps) {
  return (
    <Alert>
      <FileWarningIcon />
      <AlertTitle>No preview</AlertTitle>
      <AlertDescription>
        <p>{message} You can still download it.</p>
        <Button variant="outline" size="sm" className="mt-2" asChild>
          <a href={url} download={name}>
            Download {name}
          </a>
        </Button>
      </AlertDescription>
    </Alert>
  )
}
