import { QueryError } from '@/components/query-error'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Skeleton } from '@/components/ui/skeleton'
import { formatMoney } from '@/lib/format'
import { useRequest } from '@/lib/use-request'

import { invoicesApi } from '../api'
import { outstandingAmount, overdueCount } from '../invoice-rules'

function SummaryCard({ title, value }: { title: string; value: string }) {
  return (
    <Card role="region" aria-label={title}>
      <CardHeader>
        <CardTitle className="text-muted-foreground">{title}</CardTitle>
      </CardHeader>
      <CardContent className="text-2xl font-semibold tabular-nums">{value}</CardContent>
    </Card>
  )
}

export function InvoicesSummary() {
  const unpaid = useRequest((signal) => invoicesApi.unpaid(signal), [])

  if (unpaid.error) return <QueryError title="Could not load the summary" onRetry={unpaid.reload} />
  if (!unpaid.data) return <Skeleton aria-label="Loading summary" className="h-28" />

  return (
    <div className="grid gap-4 sm:grid-cols-2 lg:max-w-2xl">
      <SummaryCard title="Outstanding" value={formatMoney(outstandingAmount(unpaid.data))} />
      <SummaryCard title="Overdue" value={String(overdueCount(unpaid.data))} />
    </div>
  )
}
