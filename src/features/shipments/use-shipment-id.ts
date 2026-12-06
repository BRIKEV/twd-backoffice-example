import { useParams } from 'react-router'

export const useShipmentId = () => Number(useParams().shipmentId)
