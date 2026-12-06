import type { ReactNode } from 'react'

type EmptyStateProps = {
  title: string
  action?: ReactNode
}

export function EmptyState({ title, action }: EmptyStateProps) {
  return (
    <div className="rounded-md border border-dashed p-10 text-center">
      <p className="font-medium">{title}</p>
      {action}
    </div>
  )
}
