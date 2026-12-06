import { Link } from 'react-router'

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card'
import { Progress } from '@/components/ui/progress'

import type { Warehouse } from '../types'
import { usagePercent, usageText } from '../warehouse-rules'

type WarehouseCardProps = {
  warehouse: Warehouse
  /** Units stored in the warehouse right now. */
  used: number
}

export function WarehouseCard({ warehouse, used }: WarehouseCardProps) {
  const titleId = `warehouse-${warehouse.id}-name`
  const text = usageText(used, warehouse)
  const percent = usagePercent(used, warehouse)

  return (
    <Card role="article" aria-labelledby={titleId}>
      <CardHeader>
        <CardTitle>
          <h2 id={titleId}>
            <Link to={`/warehouses/${warehouse.id}`} className="hover:underline">
              {warehouse.name}
            </Link>
          </h2>
        </CardTitle>
        <CardDescription>
          {warehouse.code} · {warehouse.city}, {warehouse.country}
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-2">
        <Progress
          aria-label={`${warehouse.name} capacity`}
          value={percent}
          getValueLabel={() => text}
        />
        <p className="text-sm text-muted-foreground tabular-nums">{text}</p>
      </CardContent>
    </Card>
  )
}
