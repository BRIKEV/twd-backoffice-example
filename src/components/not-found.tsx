import { Link } from 'react-router'

import { Button } from '@/components/ui/button'

type NotFoundProps = {
  /** "Order", "Customer"… */
  thing: string
  backTo: string
  backLabel: string
  description?: string
}

/** What a detail page shows when the server answers 404. */
export function NotFound({
  thing,
  backTo,
  backLabel,
  description = 'It may have been deleted.',
}: NotFoundProps) {
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">{thing} not found</h1>
      <p className="text-muted-foreground">{description}</p>
      <Button asChild variant="outline">
        <Link to={backTo}>{backLabel}</Link>
      </Button>
    </div>
  )
}
