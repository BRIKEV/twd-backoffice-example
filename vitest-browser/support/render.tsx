import { render } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { StrictMode } from 'react'
import { createMemoryRouter, RouterProvider } from 'react-router'

import { routes } from '@/app/router'
import { Toaster } from '@/components/ui/sonner'
import { TooltipProvider } from '@/components/ui/tooltip'
// The app's styles, as src/main.tsx loads them: in a real browser, layout depends on them.
import '@/index.css'

/**
 * Renders the whole app at `url`, as `src/main.tsx` does, in a memory router. Returns the router
 * (its `state.location` is the app's URL) and a `user` to click and type with.
 */
export const renderApp = (url: string) => {
  const router = createMemoryRouter(routes, { initialEntries: [url] })
  const user = userEvent.setup()
  const view = render(
    <StrictMode>
      <TooltipProvider>
        <RouterProvider router={router} />
        <Toaster />
      </TooltipProvider>
    </StrictMode>,
  )
  return { ...view, router, user }
}

/** The app's current path and search, e.g. `/orders?search=ada`. */
export const currentUrl = (router: ReturnType<typeof createMemoryRouter>) =>
  router.state.location.pathname + router.state.location.search
