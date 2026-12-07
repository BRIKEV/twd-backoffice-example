import { LoaderCircleIcon } from 'lucide-react'
import { Navigate, Outlet, useLocation } from 'react-router'

import { QueryError } from '@/components/query-error'

import { session, useSession } from '../session'

/** Renders the app only for a signed-in user; anyone else goes to the login page. */
export function RequireSession() {
  const current = useSession()
  const location = useLocation()

  if (current.status === 'loading') {
    return (
      <div role="status" className="flex h-svh items-center justify-center gap-2">
        <LoaderCircleIcon className="size-5 animate-spin" />
        Loading your session
      </div>
    )
  }

  if (current.status === 'error') {
    return (
      <div className="mx-auto max-w-md p-10">
        <QueryError title="Could not check your session" onRetry={() => session.refresh()} />
      </div>
    )
  }

  if (current.status === 'signed-out') {
    const params = new URLSearchParams({ redirect: location.pathname + location.search })
    if (current.expired) params.set('expired', 'true')
    return <Navigate to={`/login?${params}`} replace />
  }

  return <Outlet />
}
