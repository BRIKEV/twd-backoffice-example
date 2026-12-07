import codeCoverage from '@cypress/code-coverage/task'
import { defineConfig } from 'cypress'

/**
 * Cypress's defaults, with what the comparison needs: no retries (a test passes on its first
 * attempt or it fails, as in TWD) and the official coverage plugin, on when CY_COVERAGE is set
 * (the app is then served instrumented, see package.json). The dev server runs without TWD's
 * plugin, on its own port.
 */
export default defineConfig({
  e2e: {
    baseUrl: process.env.CY_COVERAGE ? 'http://localhost:5179' : 'http://localhost:5178',
    specPattern: 'cypress/e2e/**/*.cy.ts',
    retries: 0,
    env: { coverage: !!process.env.CY_COVERAGE },
    setupNodeEvents(on, config) {
      codeCoverage(on, config)
      return config
    },
  },
})
