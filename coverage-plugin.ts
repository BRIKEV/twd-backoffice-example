import { createInstrumenter } from 'istanbul-lib-instrument'
import type { Plugin } from 'vite-plus'

// Our code only: not the tests, their mocks and helpers, or the shadcn components we did not write.
const instrumented = /\/src\/.+\.tsx?$/
const excluded = /\.twd\.test\.tsx?$|\.mocks\.ts$|\/src\/testing\/|\/src\/components\/ui\//

/**
 * Istanbul coverage for the dev server, read by twd-cli from `window.__coverage__`.
 *
 * It instruments the TSX as written, before oxc compiles it. Instrumenting the compiled output and
 * mapping it back through source maps (what vite-plugin-istanbul does) loses whole components: oxc
 * leaves lines that only close a JSX call (`});`) unmapped, and istanbul drops every statement
 * whose end it cannot map.
 */
export function coverage({ enabled }: { enabled: boolean }): Plugin {
  const instrumenter = createInstrumenter({
    esModules: true,
    produceSourceMap: true,
    coverageGlobalScope: 'globalThis',
    coverageGlobalScopeFunc: false,
    parserPlugins: ['typescript', 'jsx'],
  })

  return {
    name: 'coverage',
    apply: 'serve',
    enforce: 'pre',
    transform(code, id) {
      const file = id.split('?')[0]!
      if (!enabled || !instrumented.test(file) || excluded.test(file)) return
      const output = instrumenter.instrumentSync(code, file)
      return { code: output, map: instrumenter.lastSourceMap() as never }
    },
  }
}
