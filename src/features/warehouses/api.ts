import { http } from '@/lib/http'

import type { StockItem, Transfer, TransferInput, Warehouse } from './types'

export const warehousesApi = {
  list: async (signal?: AbortSignal) =>
    (await http.get<Warehouse[]>('/warehouses?_sort=name&_order=asc', { signal })).data,
  get: async (id: number, signal?: AbortSignal) =>
    (await http.get<Warehouse>(`/warehouses/${id}`, { signal })).data,
  allStock: async (signal?: AbortSignal) =>
    (await http.get<StockItem[]>('/stock', { signal })).data,
  stock: async (warehouseId: number, signal?: AbortSignal) =>
    (
      await http.get<StockItem[]>(
        `/stock?warehouseId=${warehouseId}&_sort=productName&_order=asc`,
        { signal },
      )
    ).data,
  /**
   * Moves units between warehouses: records the transfer, takes the units out of the source row
   * and adds them to the destination's row for the product, creating it if there is none.
   */
  transfer: async ({ from, toWarehouseId, quantity }: TransferInput) => {
    await http.post<Transfer>('/transfers', {
      productId: from.productId,
      productName: from.productName,
      fromWarehouseId: from.warehouseId,
      toWarehouseId,
      quantity,
      createdAt: new Date().toISOString(),
    })
    await http.patch<StockItem>(`/stock/${from.id}`, { quantity: from.quantity - quantity })
    const destination = (
      await http.get<StockItem[]>(`/stock?warehouseId=${toWarehouseId}&productId=${from.productId}`)
    ).data[0]
    if (destination) {
      await http.patch<StockItem>(`/stock/${destination.id}`, {
        quantity: destination.quantity + quantity,
      })
    } else {
      await http.post<StockItem>('/stock', {
        warehouseId: toWarehouseId,
        productId: from.productId,
        productName: from.productName,
        sku: from.sku,
        quantity,
      })
    }
  },
}
