import '@testing-library/jest-dom/vitest'

import { cleanup, configure } from '@testing-library/react'
import { afterAll, afterEach, beforeAll } from 'vite-plus/test'

import { worker } from './support/api'

// Five seconds for findBy and waitFor, as Playwright's expect: a real browser animates dialogs and
// toasts and renders PDFs, where jsdom's one second was enough.
configure({ asyncUtilTimeout: 5000 })

// A real browser: no polyfills. MSW answers through its service worker, served by msw/vite.
// A request no test mocked fails the test, as it does in the other suites.
beforeAll(() => worker.start({ onUnhandledFrame: 'error', quiet: true }))
afterEach(() => {
  cleanup()
  worker.resetHandlers()
})
afterAll(() => worker.stop())
