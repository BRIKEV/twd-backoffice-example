import { useParams } from 'react-router'

export const useProductId = () => Number(useParams().productId)
