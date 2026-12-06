import { useParams } from 'react-router'

export const useRefundId = () => Number(useParams().refundId)
