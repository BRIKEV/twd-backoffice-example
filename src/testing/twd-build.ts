import { initTWD } from 'twd-js/bundled'

// Every test file in this one chunk, eager: initTWD expects loaders, so they are handed back.
const modules = import.meta.glob('/src/**/*.twd.test.{ts,tsx}', { eager: true })

/**
 * TWD inside a production build, only for the comparison in the README (VITE_TWD_BUILD=1). The
 * twd() Vite plugin only applies to `vp dev`, so the sidebar is started by hand, as the manual
 * setup in TWD's docs shows. A normal build never includes this file.
 */
export function startTwd() {
  const tests = Object.fromEntries(
    Object.entries(modules).map(([path, module]) => [path, () => Promise.resolve(module)]),
  )
  initTWD(tests, { open: true, position: 'right', search: true })
}
