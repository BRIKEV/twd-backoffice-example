import { randomUUID } from 'node:crypto'
import { mkdir, writeFile } from 'node:fs/promises'

import { test as base } from '@playwright/test'

export { expect } from '@playwright/test'

/** Where each test leaves its istanbul coverage for `vp run collect:coverage:playwright`. */
const COVERAGE_DIR = '.nyc-playwright'

/**
 * Playwright's `test` with coverage: with PW_COVERAGE set, the app is served instrumented
 * (coverage-plugin.ts) and every test saves `window.__coverage__` when it ends. Playwright has no
 * coverage of its own for istanbul, so every spec imports `test` from here.
 */
export const test = base.extend<{ coverage: void }>({
  coverage: [
    async ({ page }, use) => {
      await use()
      if (!process.env.PW_COVERAGE) return
      const coverage = await page.evaluate(
        () => (window as unknown as { __coverage__?: unknown }).__coverage__,
      )
      if (!coverage) return
      await mkdir(COVERAGE_DIR, { recursive: true })
      await writeFile(`${COVERAGE_DIR}/${randomUUID()}.json`, JSON.stringify(coverage))
    },
    { auto: true },
  ],
})
