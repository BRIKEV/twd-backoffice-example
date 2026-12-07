import { defineConfig, devices } from '@playwright/test'

/**
 * The official `npm init playwright` template, with changes for the comparison: no retries (a test
 * passes on its first attempt or it fails, as in TWD), Chromium only (TWD runs in Chrome too), and
 * its own dev server on port 5174, without TWD's plugin.
 */
// PW_PREVIEW=1 runs the same tests against a production build (`vp build` + `vp preview`), as
// many teams run Playwright, instead of the dev server TWD needs.
const preview = !!process.env.PW_PREVIEW
// PW_COVERAGE=1 serves instrumented code on its own port, so a running plain server is not reused.
const withCoverage = !!process.env.PW_COVERAGE
const port = preview ? 5175 : withCoverage ? 5176 : 5174
const baseURL = `http://localhost:${port}`

/**
 * The official `npm init playwright` template, with changes for the comparison: no retries (a test
 * passes on its first attempt or it fails, as in TWD), Chromium only (TWD runs in Chrome too), and
 * its own dev server on port 5174, without TWD's plugin.
 */

export default defineConfig({
  testDir: './playwright',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: 0,
  workers: process.env.CI ? 1 : undefined,
  reporter: process.env.CI ? [['list'], ['html', { open: 'never' }]] : 'list',
  use: {
    baseURL,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: preview
      ? 'WITHOUT_TWD=1 vp build && vp preview --port 5175 --strictPort'
      : `WITHOUT_TWD=1 ${withCoverage ? 'INSTRUMENT=1 ' : ''}vp dev --port ${port} --strictPort`,
    url: baseURL,
    reuseExistingServer: true,
  },
})
