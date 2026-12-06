import { useParams } from 'react-router'

export const useTicketId = () => Number(useParams().ticketId)
