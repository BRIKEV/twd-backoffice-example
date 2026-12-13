# twd-backoffice-example

Back-office demo app (React + shadcn + Tailwind on Vite+) that grows feature by feature to show TWD
on a large, plainly built product. See README.md for structure and commands.

## Conventions

- Feature-sliced and flat: `src/features/<name>/{api,types,*-rules}.ts`, `components/`,
  `pages/`, `routes.tsx`, `tests/`. No layers, barrels, DI containers or per-feature aliases.
- The API is json-server 0.17 conventions (`_page`, `_limit`, `_sort`, `q`, `X-Total-Count`),
  served by `db.json` locally and mocked with `twd.mockRequest` in tests.
- No data library: axios (`src/lib/http.ts`) plus `useRequest` (`src/lib/use-request.ts`) for
  reads; writes are plain async handlers. There is no cache, so after a write that navigates, the
  next page fetches again: a test mocks the updated response before the write.
- Coverage comes from `coverage-plugin.ts` (istanbul on the source, before oxc), not
  `vite-plugin-istanbul`, whose source-map remapping drops JSX-only components.
- `useRequest(request, deps, { keepPrevious })`: list pages pass `keepPrevious: true` so the
  table stays while the next page loads; detail pages must not, or they show the previous record.
- Shared building blocks live in `src/components` (PageHeader, QueryError, EmptyState, NotFound,
  ListPagination, SearchForm, ConfirmAction) and `src/lib` (http, useRequest, listQuery, format).
- `retryCount` is 1 in twd.config.json: a test passes on its first attempt or it fails.
- Contract testing: `contracts/openapi.json` (OpenAPI 3.1) describes the API, and twd-cli checks
  every TWD mock against it in `error` mode (`contracts` in twd.config.json). A mock answers with
  what the real API would: a full record, `{ message }` for an error status. A new endpoint, field
  or status goes into the spec first. The one known warning is `POST /logout` (204 has no body).
- TWD mock URLs match as a prefix up to `?`, `&`, `#` or the end, and the first matching rule wins:
  `/api/stock` also answers `/api/stock?warehouseId=1`. Register the more specific mock first, or
  use a more specific URL.
- `twd.visit(url)` only remounts the page when the URL is identical to the current one. A page
  whose request runs once on mount needs `twd.visit(url, true)` when the previous test may have
  left the browser on the same path with other search params.
- Run the TWD suite without json-server (`vp run api`) running, as CI does: a request the test did
  not mock then fails through the proxy. With json-server up it reaches the real API, the test
  passes by accident, and the write lands in db.json.
- Sonner toasts outlive a test (~4 s vs ~0.3 s per test): use toast texts unique to each test.
- Radix portals (select options, dialogs) need
  `screenDomGlobal`, not `screenDom`.
- Every test signs in first: `beforeEach` calls `signInAs(users.admin)` from
  `src/testing/session.ts` (it mocks `GET /api/me` and refreshes the session). Role tests sign in
  as another user; `signOut()` mocks `/api/me` as 401.
- Roles: areas and capabilities in `src/features/auth/permissions.ts`. Routes are wrapped in
  `RequireArea`; pages and actions check `can(user, capability)`.
- Drag and drop (ticket board, dnd-kit): tests drag with `userEvent.pointer` and real coordinates
  from `getBoundingClientRect` (see `dragTo` in `ticket-board.twd.test.ts`), and with the keyboard
  (space, arrows, space). Both need the browser's real layout, which TWD has.
- Component mocking: wrap the component in `<MockedComponent name>` from `twd-js/ui` (see
  `document-preview.tsx`) and replace it with `twd.mockComponent(name, …)`; tests that do call
  `twd.clearComponentMocks()` in `beforeEach`. Tests with JSX are `.twd.test.tsx`.
- Module mocking: a module tests must replace exports a default object (`spreadsheet.ts`), and
  tests stub its property with Sinon and call `Sinon.restore()` in `beforeEach`/`afterEach`.
- The app runs in React StrictMode, so effects run twice in dev: a stubbed loader is called twice
  (assert with `alwaysCalledWith…`, not `calledOnce…`), and an effect's cleanup must ignore the
  result of the work it cancelled.
- Playwright port (`playwright/`, for the comparison in the README): one spec per TWD test file,
  same cases and names. Fixture data lives in `src/features/*/tests/*.fixtures.ts` (no `twd-js`
  import) and is shared by both; `*.mocks.ts` (TWD) and `playwright/<f>/*.mocks.ts` (Playwright)
  only wrap it. A new or changed TWD case gets the same change in its spec. Specs import `test`
  and `expect` from `playwright/support/test.ts` (coverage fixture), mock with `mockApi` from
  `playwright/support/api.ts` (the newest route wins), and keep the official template config.
- Cypress port (`cypress/e2e/`, same rules): one `.cy.ts` per TWD test file, mocks in
  `cypress/e2e/<f>/<f>.mocks.ts` with the same aliases as TWD (`cy.wait('@getOrders')`),
  `mockApi` from `cypress/support/api.ts` (the newest intercept wins), queries from
  `@testing-library/cypress` (no `data-cy` in the app). Radix select options need
  `.click('right')` or a keyboard pick: Cypress's click does not move the pointer and Radix
  ignores it.
- Vitest port (`vitest/`, same rules): one `.test.tsx` per TWD test file, jsdom +
  `@testing-library/react` + `user-event` + jest-dom + MSW (`vitest/support/api.ts`, the newest
  mock wins and returns the requests it answered). `renderApp(url)` renders the app's `routes`
  (exported from `src/app/router.tsx`) in a memory router; `currentUrl(router)` is the URL.
  Components and modules are mocked with `vi.mock`/`vi.spyOn`. Sonner toasts start at opacity 0
  in jsdom: check them with `waitFor(() => expect(getByText(…)).toBeVisible())`. Cases that need
  real layout (dnd-kit drags) or canvas (pdf.js) are `it.skip` with a `Not portable to jsdom`
  comment. Config is the `test` block in vite.config.ts; `vp test` runs it.
- Vitest Browser Mode port (`vitest-browser/`, same rules): a copy of the jsdom port run in
  Chromium through Vitest's Playwright provider, the `browser` project in vite.config.ts (`jsdom`
  is the other); `vp run test:vitest-browser`. MSW runs as a service worker (`msw/browser`,
  served by `msw/vite` in `worker-only` mode); `renderApp` loads `src/index.css`. Visibility
  checks use `waitFor(() => expect(…).toBeVisible())`, since dialogs and toasts animate; Radix
  selects in forms are clicked with Browser Mode's `userEvent` (`vite-plus/test/browser/context`).
- Playwright's and Cypress's dev servers run without TWD's plugin (`WITHOUT_TWD=1`). Ports: TWD 5173,
  Playwright 5174 (5175 build, 5176 coverage), Cypress 5178 (5179 coverage).
- Dates are formatted in UTC and money in EUR/en-US so tests are deterministic.
- `twd-js` and `twd-cli` are pinned exactly (see `minimumReleaseAgeExclude` in pnpm-workspace.yaml).

<!--VITE PLUS START-->

# Using Vite+, the Unified Toolchain for the Web

This project is using Vite+, a unified toolchain built on top of Vite, Rolldown, Vitest, tsdown, Oxlint, Oxfmt, and Vite Task. Vite+ wraps runtime management, package management, and frontend tooling in a single global CLI called `vp`. Vite+ is distinct from Vite, and it invokes Vite through `vp dev` and `vp build`. Run `vp help` to print a list of commands and `vp <command> --help` for information about a specific command.

Docs are local at `node_modules/vite-plus/docs` or online at https://viteplus.dev/guide/.

## Built-in Commands vs Scripts

`vp <name>` runs a built-in command. `vp run <name>` runs a `package.json` script or a `vite.config.ts` task. Scripts cannot overwrite built-ins, so `vp dev` and `vp run dev` may do different things. Check `package.json` and `vite.config.ts` first, and run `vp run <name>` when the project defines a script or task with that name.

## Tool Versions

Run `vp toolchain` to show versions and relationships in the active Vite+
release. Add a tool name to select part of the graph. For example, run
`vp toolchain vite`. Use `--global` to ignore the local `vite-plus` package. Use
`vp why <package>` to show the package-manager dependency graph.

## Review Checklist

- [ ] Run `vp install` after pulling remote changes and before getting started.
- [ ] Run `vp check` and `vp test` to format, lint, type check and test changes.
- [ ] Check if there are `vite.config.ts` tasks or `package.json` scripts necessary for validation, run via `vp run <script>`.
- [ ] If setup, runtime, or package-manager behavior looks wrong, run `vp env doctor` and include its output when asking for help.

<!--VITE PLUS END-->
