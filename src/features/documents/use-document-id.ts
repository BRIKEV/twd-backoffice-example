import { useParams } from 'react-router'

export const useDocumentId = () => Number(useParams().documentId)
