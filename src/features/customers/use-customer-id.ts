import { useParams } from 'react-router'

export const useCustomerId = () => Number(useParams().customerId)
