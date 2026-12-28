import { fileURLToPath, URL } from 'node:url'

import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { twd } from 'twd-js/vite-plugin'
import { msw } from 'msw/vite'
import { defineConfig, lazyPlugins } from 'vite-plus'
import { playwright } from 'vite-plus/test/browser-playwright'

import { coverage } from './coverage-plugin.ts'

// Playwright and Cypress run against their own dev server without TWD's sidebar, mock service
// worker and test files, so they cost them nothing on each page load. Vitest (VITEST is set by
// `vp test`) leaves them out too, and collects its own coverage.
const withoutTwd = !!process.env.WITHOUT_TWD || !!process.env.VITEST

export default defineConfig({
  staged: {
    '*': 'vp check --fix',
  },
  lint: {
    plugins: ['react', 'typescript', 'oxc'],
    jsPlugins: [
      { name: 'vite-plus', specifier: 'vite-plus/oxlint-plugin' },
      { name: 'twd', specifier: 'twd-lint' },
    ],
    rules: {
      'react/rules-of-hooks': 'error',
      'vite-plus/prefer-vite-plus-imports': 'error',
    },
    overrides: [
      {
        files: ['**/*.twd.test.{ts,tsx}'],
        rules: {
          'twd/no-focused-tests': 'error',
          'twd/runner-imports': 'error',
          'twd/no-missing-await': 'error',
          'twd/no-request-body': 'error',
        },
      },
    ],
    options: { typeAware: true, typeCheck: true },
  },
  fmt: {
    semi: false,
    singleQuote: true,
    printWidth: 100,
  },
  plugins: lazyPlugins(() => [
    react(),
    tailwindcss(),
    ...(withoutTwd
      ? []
      : [
          twd({
            testFilePattern: '/**/*.twd.test.{ts,tsx}',
            open: true,
            // On the left it covers the app's own sidebar drawer.
            position: 'right',
            search: true,
            pace: true,
          }),
        ]),
    // `vp run dev:ci` sets CI and serves instrumented code; twd-cli collects the coverage.
    // INSTRUMENT does the same for the Playwright and Cypress servers, whose tests save it.
    coverage({ enabled: (!!process.env.CI && !withoutTwd) || !!process.env.INSTRUMENT }),
  ]),
  // The two Vitest ports of the suite, for the comparison in the README, both with Testing Library
  // and MSW: `jsdom` (vitest/) and Browser Mode in Chromium through Playwright (vitest-browser/).
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: 'jsdom',
          include: ['vitest/**/*.test.{ts,tsx}'],
          environment: 'jsdom',
          setupFiles: ['./vitest/setup.ts'],
        },
      },
      {
        extends: true,
        // Serves MSW's service worker script to the browser; the app itself does not use it.
        plugins: [msw({ mode: 'worker-only' })],
        test: {
          name: 'browser',
          include: ['vitest-browser/**/*.test.{ts,tsx}'],
          setupFiles: ['./vitest-browser/setup.ts'],
          browser: {
            enabled: true,
            provider: playwright(),
            headless: true,
            // Desktop, as Playwright's default: Vitest's is a 414 x 896 phone, which hides the sidebar.
            viewport: { width: 1280, height: 720 },
            instances: [{ browser: 'chromium' }],
          },
        },
      },
    ],
    coverage: {
      provider: 'istanbul',
      include: ['src/**/*.{ts,tsx}'],
      // The same files as coverage-plugin.ts instruments for the other suites.
      exclude: [
        'src/**/*.twd.test.{ts,tsx}',
        'src/**/*.mocks.ts',
        'src/testing/**',
        'src/components/ui/**',
      ],
      reporter: ['text-summary'],
      reportsDirectory: 'coverage-vitest',
    },
  },
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url)),
    },
  },
  server: {
    // `vp run api` serves the seed data in db.json on port 3001.
    proxy: {
      '/api': { target: 'http://localhost:3001', rewrite: (path) => path.replace(/^\/api/, '') },
    },
  },
})
