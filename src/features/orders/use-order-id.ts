import { useParams } from 'react-router'

export const useOrderId = () => Number(useParams().orderId)
