import { Link } from 'react-router'

import { Button } from '@/components/ui/button'

import { homePath, roleLabel } from '../permissions'
import { useUser } from '../session'

/** What a user sees on a page their role cannot open. */
export function Forbidden() {
  const user = useUser()
  return (
    <div className="space-y-4">
      <h1 className="text-2xl font-semibold">You don't have access to this page</h1>
      <p className="text-muted-foreground">
        Your role ({roleLabel[user.role]}) cannot open it. Ask an admin if you need it.
      </p>
      <Button asChild variant="outline">
        <Link to={homePath(user)}>Go to your home page</Link>
      </Button>
    </div>
  )
}
