import { Outlet } from 'react-router'

import { canAccess, type Area } from '../permissions'
import { useUser } from '../session'
import { Forbidden } from './forbidden'

/** Guards the routes of one area of the back office. */
export function RequireArea({ area }: { area: Area }) {
  const user = useUser()
  return canAccess(user, area) ? <Outlet /> : <Forbidden />
}
