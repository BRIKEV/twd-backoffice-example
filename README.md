# twd-backoffice-example

A back office for a small commerce business — orders, customers, invoices, shipments and more —
built the way most teams would build it, and tested with [TWD](https://twd.dev) while it runs.

It is meant to grow into a large app with many features, to show that a plain setup carries a big
product without inventing anything: no custom architecture, no generators, no clever build config.

## Comparison

This repo compares TWD with Playwright (Cypress comes next) on the same app, **as integration
tests**: every screen and case of the app, one test per case, with the API mocked inside the test.
It is not an end-to-end comparison. End-to-end tests of a few flows against a real backend are
Playwright's and Cypress's place; covering every case of the app is TWD's, and that is what is
measured here.

The same rules for every tool:

- The same 209 cases in 28 files, ported one to one, with the same fixture data
  (`src/features/*/tests/*.fixtures.ts`).
- The API is mocked with each tool's own mocking (`twd.mockRequest`, Playwright's `page.route`):
  no json-server, no backend.
- No retries: a test passes on its first attempt or it fails. Headless Chromium.
- Each tool as it is meant to be used. Playwright keeps its official template (`npm init
  playwright`): parallel workers locally, one worker in CI, and every test isolated in a fresh
  browser context, as its best practices ask. TWD runs every test in one tab, one after another.

| Tool                  | Runs against     | Workers       | Tests | Local run | CI: test step | CI: whole job | Coverage (lines) |
| --------------------- | ---------------- | ------------- | ----: | --------: | ------------: | ------------: | ---------------: |
| TWD                   | dev server       | 1             |   209 |      51 s |          52 s |    1 min 21 s |           97.9 % |
| Playwright (template) | dev server       | 5 local, 1 CI |   209 |   1.9 min |       pending |       pending |          97.8 %¹ |
| Playwright            | dev server       | 1             |   209 |   4.7 min |               |               |                  |
| TWD                   | production build | 1             |   209 |      44 s |               |               |               –³ |
| Playwright            | production build | 5             |   209 |    ~40 s² |               |               |               –³ |
| Playwright            | production build | 1             |   209 |     110 s |               |               |               –³ |

1. Needs extra work, see below.
2. Between 37 and 47 s over four runs.
3. A production build is not instrumented; covering it would need its own instrumented build.

How the numbers were taken:

- **Local**: an Apple M4 (10 cores), Node 26, nothing else running. TWD is the median of three
  runs of `twd-cli run` without coverage. Playwright with the template runs on 5 workers (its
  default: half the cores).
- **CI**: GitHub Actions `ubuntu-latest`, Node 24, with coverage on for both tools (workflows in
  `.github/workflows`). The whole job includes checkout, install, `vp check` and the coverage
  report.
- **Production build**: `vp build` + `vp preview`, the way many teams run Playwright. TWD's Vite
  plugin only applies to `vp dev`, so for this row the build starts TWD by hand
  (`src/testing/twd-build.ts`, the manual setup in TWD's docs) when `VITE_TWD_BUILD` is set; a
  normal build leaves it out. TWD is the median of three runs.

### What Playwright needed beyond its template

Nothing had to be marked as not portable: all 209 cases run in Playwright. These are the extras the
port needed:

- **A mock helper** (`playwright/support/api.ts`): `page.route` matches globs or predicates, so a
  helper gives it TWD's "prefix up to `?`, `&` or `#`" URL matching and records the requests it
  answered. The newest route wins in Playwright (the first matching rule wins in TWD), so a general
  mock has to be registered before a specific one.
- **Its own dev server** without TWD's Vite plugin, so TWD's sidebar and test files cost it
  nothing (`PLAYWRIGHT=1`, port 5174).
- **Coverage**: Playwright has no istanbul coverage. The app is served instrumented and an
  automatic fixture saves `window.__coverage__` after each test (`playwright/support/test.ts`),
  which every spec imports instead of `@playwright/test`.
- **No component or module mocking**: the document tests that swap the PDF viewer
  (`twd.mockComponent`) or stub the spreadsheet reader (Sinon) serve generated PDF and Excel files,
  or broken ones, through `page.route` instead, and run the real pdf.js and reader.
- **Drag and drop**: `locator.dragTo` does not move a dnd-kit card; the drags use `page.mouse`
  step by step. Keyboard moves wait for dnd-kit's screen reader announcement and one macrotask
  between keys, because Playwright sends keys back to back.
- **Waiting for requests**: there is no `waitForRequest` by name; tests poll the requests a mock
  answered (`expect.poll`).
- **Exact names**: Playwright's `name` matches a substring by default, so a few locators need
  `exact: true`.

Things that are simpler in Playwright: each test starts on a fresh page, so state never leaks from
one test to the next (toasts, mocks, a mounted screen), which TWD tests have to take care of.

## Stack

- [Vite+](https://viteplus.dev) (`vp`) for dev server, build, lint, format and type check
- React 19, React Router, axios — data is loaded with a 30-line `useRequest` hook, no data library
- [shadcn/ui](https://ui.shadcn.com) + Tailwind CSS v4
- react-hook-form + zod for forms
- pdf.js and read-excel-file for document previews
- `twd-js` for in-browser tests (with Sinon for module mocking), `twd-cli` to run them headless in CI, `twd-relay` for AI agents
- `json-server` with `db.json` as a local API for demos, plus `mock-api/auth.cjs` for sign-in

## Structure

One folder per feature, nothing shared until two features need it:

```
src/
  app/                  router, layout, sidebar
  components/           app-wide pieces (page header, error alert)
  components/ui/        shadcn components, generated by `shadcn add`
  lib/                  axios instance, useRequest, formatting
  features/
    orders/
      api.ts            HTTP calls with axios
      order-rules.ts    business rules (totals, status flow)
      types.ts
      components/       UI pieces of the feature
      pages/            one component per route
      routes.tsx        the routes the feature adds
      tests/            TWD tests and their mocks
```

Sign-in is a cookie session: `POST /api/login`, `GET /api/me`, `POST /api/logout`. Locally
`mock-api/auth.cjs` answers them; in tests they are mocked like any other request. Every demo
account uses the password `demo1234`, and the login page lists them:

| Account     | Role      | Areas              | Can                      |
| ----------- | --------- | ------------------ | ------------------------ |
| Ana Torres  | Admin     | all                | everything               |
| Marco Ruiz  | Sales     | Sales, Catalog     | create and change orders |
| Lena Vogel  | Finance   | Finance, Sales     | read orders              |
| Omar Haddad | Logistics | Logistics, Catalog |                          |
| Sofia Marin | Support   | Support, Sales     | read orders              |

Areas and capabilities live in `src/features/auth/permissions.ts`.

Adding a feature: create `src/features/<name>`, export its routes, add them to `src/app/router.tsx`
and a link to `src/app/app-sidebar.tsx`.

## Commands

```bash
vp install
vp run serve:dev   # local API on :3001 and the app on :5173 (TWD sidebar included)
vp dev             # the app alone; the tests mock every request
vp check           # format, lint (incl. twd-lint), type check
vp build

# CI flow
vp exec twd-js init public --save
vp run dev:ci      # dev server with coverage instrumentation
vp run test:ci     # TWD tests headless
vp run collect:coverage:text

# Playwright (the same suite, for the comparison)
vp exec playwright install chromium
vp run test:playwright                 # starts its own dev server on :5174
vp run test:playwright:coverage        # instrumented, then:
vp run collect:coverage:playwright
PW_PREVIEW=1 vp run test:playwright    # against a production build

# TWD against a production build (twd-cli reads the url from twd.config.json: point it at :5177)
VITE_TWD_BUILD=1 vp build --outDir dist-twd && vp preview --outDir dist-twd --port 5177
```

## Coverage

`vp run dev:ci` serves code instrumented by `coverage-plugin.ts`, a small Vite plugin that runs
istanbul on the TSX as written, before oxc compiles it. `vite-plugin-istanbul` instruments the
compiled output and maps it back through source maps instead; oxc leaves lines that only close a
JSX call (`});`) unmapped, so whole components dropped out of the report.

## Features

| Area      | Feature    | What it covers                                                                                                               | Tests   |
| --------- | ---------- | ---------------------------------------------------------------------------------------------------------------------------- | ------- |
|           | Auth       | sign in and redirect back, wrong password, demo accounts, sign out, expired session, areas and actions per role              | 17      |
| Sales     | Orders     | list with search, status filter, pagination; detail with status flow, cancel, delete, notes; create and edit with line items | 30      |
| Sales     | Customers  | list, create and edit in a dialog, detail with overview and orders tabs, activate/deactivate                                 | 18      |
| Finance   | Invoices   | list with outstanding/overdue summary, detail with payments, send, record payment, void                                      | 14      |
| Finance   | Payments   | list with method and status filters, record a payment against an open invoice                                                | 10      |
| Finance   | Refunds    | status tabs, request a refund for an order, approve, reject with a note, mark refunded                                       | 15      |
| Finance   | Documents  | upload with checks, type filter, search; PDF viewer (pdf.js), Excel preview per sheet, images; delete                        | 23      |
| Catalog   | Products   | category and low-stock filters, create and edit with supplier, archive                                                       | 14      |
| Catalog   | Suppliers  | list, create and edit, detail with supplied products, deactivate                                                             | 15      |
| Logistics | Shipments  | carrier and status filters, tracking timeline, in transit / delivered / returned                                             | 15      |
| Logistics | Warehouses | capacity cards, stock per warehouse, stock transfers between warehouses                                                      | 11      |
| Support   | Tickets    | inbox with filters, conversation, reply, assign, close and reopen; kanban board with drag and drop (mouse and keyboard)      | 27      |
|           | **Total**  |                                                                                                                              | **209** |

The documents tests show TWD's other two kinds of mocks. The PDF viewer is wrapped in
`MockedComponent` and swapped with `twd.mockComponent` to drive its callbacks (pages found, file
broken); the Excel reader is a default-export object stubbed with Sinon. One test of each runs the
real pdf.js and the real reader on the files in `public/samples`.

The whole suite runs headless with `twd-cli` in about 50 seconds on a laptop, with no retries.
