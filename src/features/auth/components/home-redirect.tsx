import { Navigate } from 'react-router'

import { homePath } from '../permissions'
import { useUser } from '../session'

export function HomeRedirect() {
  return <Navigate to={homePath(useUser())} replace />
}
