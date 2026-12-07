import { Link } from 'react-router'

import { Button } from '@/components/ui/button'
import { homePath } from '@/features/auth/permissions'
import { useUser } from '@/features/auth/session'

export function NotFoundPage() {
  const user = useUser()
  return (
    <div className="flex flex-col items-start gap-4">
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-muted-foreground">The page you are looking for does not exist.</p>
      <Button asChild>
        <Link to={homePath(user)}>Go to your home page</Link>
      </Button>
    </div>
  )
}
