import { useParams } from 'react-router'

export const useInvoiceId = () => Number(useParams().invoiceId)
