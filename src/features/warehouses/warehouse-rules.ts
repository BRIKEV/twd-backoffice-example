import { formatNumber } from '@/lib/format'

import type { StockItem, Warehouse } from './types'

/** Units stored in a warehouse: the sum of its stock rows. */
export const unitsStored = (warehouseId: number, stock: StockItem[]) =>
  stock
    .filter((item) => item.warehouseId === warehouseId)
    .reduce((sum, item) => sum + item.quantity, 0)

/** How full a warehouse is, 0–100. Over capacity still reads as 100. */
export const usagePercent = (units: number, warehouse: Pick<Warehouse, 'capacity'>) =>
  warehouse.capacity > 0 ? Math.min(100, Math.round((units / warehouse.capacity) * 100)) : 0

export const usageText = (used: number, warehouse: Pick<Warehouse, 'capacity'>) =>
  `${formatNumber(used)} of ${formatNumber(warehouse.capacity)} units`

/** Rows whose product name contains the filter, ignoring case. */
export const filterStock = (stock: StockItem[], filter: string) => {
  const term = filter.trim().toLowerCase()
  return term ? stock.filter((item) => item.productName.toLowerCase().includes(term)) : stock
}
