import { useParams } from 'react-router'

export const useSupplierId = () => Number(useParams().supplierId)
