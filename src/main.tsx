import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { RouterProvider } from 'react-router'

import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'

import { session } from '@/features/auth/session'

import { router } from './app/router'
import './index.css'

// Only in the build measured for the README comparison; a normal build drops this branch.
if (import.meta.env.VITE_TWD_BUILD) {
  void import('./testing/twd-build').then(({ startTwd }) => startTwd())
}

// Find out who is signed in before anything else.
void session.refresh()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <TooltipProvider>
      <RouterProvider router={router} />
      <Toaster />
    </TooltipProvider>
  </StrictMode>,
)
