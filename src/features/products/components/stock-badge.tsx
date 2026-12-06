import { Badge } from '@/components/ui/badge'

import { stockLabel, stockLevel } from '../product-rules'

const variant = { out: 'destructive', low: 'secondary', in: 'outline' } as const

export function StockBadge({ stock }: { stock: number }) {
  const level = stockLevel(stock)
  return <Badge variant={variant[level]}>{stockLabel[level]}</Badge>
}
