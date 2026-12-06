import { useParams } from 'react-router'

export const useWarehouseId = () => Number(useParams().warehouseId)
