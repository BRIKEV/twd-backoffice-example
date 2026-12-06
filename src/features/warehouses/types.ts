export type Warehouse = {
  id: number
  code: string
  name: string
  city: string
  country: string
  capacity: number
}

export type StockItem = {
  id: number
  warehouseId: number
  productId: number
  productName: string
  sku: string
  quantity: number
}

export type Transfer = {
  id: number
  productId: number
  productName: string
  fromWarehouseId: number
  toWarehouseId: number
  quantity: number
  createdAt: string
}

export type TransferInput = {
  /** The stock row the units leave. */
  from: StockItem
  toWarehouseId: number
  quantity: number
}
