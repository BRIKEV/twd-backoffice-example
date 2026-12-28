# twd-backoffice-example

A back office for a small commerce business (orders, customers, invoices, shipments and more),
built the way most teams would build it, and tested with [TWD](https://twd.dev) while it runs.

It is meant to grow into a large app with many features, to show that a plain setup carries a big
product without inventing anything: no custom architecture, no generators, no clever build config.

**TL;DR**: the same 209 integration tests, ported one to one to Playwright, Cypress, Vitest
(jsdom and Browser Mode) and TWD, with the API mocked and no retries.

- **CI, with coverage**: Vitest (jsdom, no browser) 36 s, Vitest Browser Mode 44 s, TWD 58 s,
  Cypress 4 min 57 s, Playwright 5 min 37 s. Every run green.
- **Laptop, without coverage**: the gap shrinks to about 2 times. TWD 51 s, Cypress 1 min 45 s,
  Playwright 1.9 min with 5 workers.
- **Production build**: Playwright with 5 workers takes about 40 s, TWD 44 s.
- **The trade-off**: TWD runs every test in one tab, one after another. No fresh context per test,
  no parallel workers.
- **Vitest Browser Mode**: all 209 in a real Chromium in 10 s on the laptop, the fastest of the
  browser suites there, with 97.5 % coverage. In CI its test step takes 44 s (median of
  4 runs so far), against 58 s for TWD.
- **Coverage**: 97.5 to 97.9 % for the browser suites. Vitest in jsdom cannot run the 5 cases that
  need real layout or canvas.

For a few end-to-end flows against a real backend, Playwright and Cypress remain the tools to use.

![CI test step for the 209 tests, median of every green run: Vitest 36 s, Vitest Browser Mode 44 s, TWD 58 s, Cypress 4 min 57 s, Playwright 5 min 37 s](docs/ci-times.svg)

![TWD's sidebar on the back office after running the whole suite: 209 passed, 0 failed](docs/twd-sidebar-209-passed.png)

Most of this README is a comparison of TWD with Playwright, Cypress and Vitest on this app. The app
itself is described after it.

**Contents**

- [Comparison](#comparison): what is compared and the rules
  - [Results](#results)
  - [Conclusions](#conclusions)
  - [What Playwright needed beyond its template](#what-playwright-needed-beyond-its-template)
  - [What Cypress needed beyond its defaults](#what-cypress-needed-beyond-its-defaults)
  - [What Vitest needed beyond its defaults](#what-vitest-needed-beyond-its-defaults)
  - [What Vitest Browser Mode needed beyond the jsdom port](#what-vitest-browser-mode-needed-beyond-the-jsdom-port)
  - [What is simpler in the other tools](#what-is-simpler-in-the-other-tools)
  - [Install and CI setup](#install-and-ci-setup)
  - [Beyond coverage](#beyond-coverage)
  - [Run from each tool's UI](#run-from-each-tools-ui)
- [The app](#the-app): stack, structure, commands, coverage and features

## Comparison

This repo compares TWD with Playwright, Cypress and Vitest on the same app, **as integration
tests**: every screen and case of the app, one test per case, with the API mocked inside the test.
It is not an end-to-end comparison. End-to-end tests of a few flows against a real backend are
Playwright's and Cypress's place; covering every case of the app is TWD's, and that is what is
measured here. Vitest with jsdom and Testing Library is how most teams write integration tests
today, so it is the closest to TWD in scope. Vitest Browser Mode runs the same kind of tests in a
real browser, so it is the closest to TWD in how it works.

This repo is maintained by the team behind TWD, and the suite was written for TWD first and then
ported. Read the results with that in mind; the ports are all here to review.

The same rules for every tool:

- The same 209 cases in 28 files, ported one to one, with the same fixture data
  (`src/features/*/tests/*.fixtures.ts`). Playwright, Cypress and Vitest Browser Mode ported every
  case; Vitest in jsdom ported 204, and the 5 that need a real browser are marked as not portable
  (see below).
- The API is mocked with each tool's own mocking (`twd.mockRequest`, Playwright's `page.route`,
  Cypress's `cy.intercept`, MSW for both Vitest ports, as Vitest's docs recommend): no
  json-server, no backend.
- No retries: a test passes on its first attempt or it fails. Headless Chrome for the three
  browser tools; Vitest runs in jsdom, without a browser.
- Each tool as it is meant to be used, with its defaults. Playwright keeps its official template
  (`npm init playwright`): parallel workers locally, one worker in CI, every test isolated in a
  fresh browser context, as its best practices ask. Cypress keeps its defaults: one browser, test
  isolation on. Vitest keeps its defaults: test files in parallel across the CPU cores, each test
  rendering the app afresh. Vitest Browser Mode keeps them too (one page per test file, files in
  parallel, Chromium through its Playwright provider) except the viewport, set to Playwright's
  1280 × 720 because its default is a 414 × 896 phone. TWD runs every test in one tab, one after
  another.
- Playwright, Cypress and Vitest run without TWD's Vite plugin, so TWD's sidebar and test files
  cost them nothing; in CI each job downloads only its own browser, and Vitest none.

### Results

| Tool                  | Runs in            | Workers                      |     Tests |  Local run | CI: test step | CI: whole job | Coverage (lines) |
| --------------------- | ------------------ | ---------------------------- | --------: | ---------: | ------------: | ------------: | ---------------: |
| Vitest (defaults)     | jsdom, no browser  | 1 per core                   | 204 / 209 |        8 s |          36 s |          59 s |          94.5 %⁵ |
| TWD                   | Chrome, dev server | 1                            |       209 |       51 s |          58 s |    1 min 26 s |           97.9 % |
| Cypress (defaults)    | Chrome, dev server | 1                            |       209 | 1 min 45 s |   4 min 57 s⁴ |    5 min 24 s |          97.7 %¹ |
| Playwright (template) | Chrome, dev server | 5 local, 1 CI                |       209 |    1.9 min |    5 min 37 s |    7 min 27 s |          97.7 %¹ |
| Vitest Browser Mode   | Chromium, Vite     | 1 page per file, in parallel |       209 |       10 s |         44 s⁶ |   1 min 29 s⁶ |          97.5 %⁵ |
| Playwright            | Chrome, dev server | 1                            |       209 |    4.7 min |               |               |                  |
| TWD                   | Chrome, build      | 1                            |       209 |       44 s |               |               |               –³ |
| Playwright            | Chrome, build      | 5                            |       209 |     ~40 s² |               |               |               –³ |
| Playwright            | Chrome, build      | 1                            |       209 |      110 s |               |               |               –³ |

1. Needs extra work, see below.
2. Between 37 and 47 s over four runs.
3. A production build is not instrumented; covering it would need its own instrumented build.
4. Cypress reports less for the specs themselves; the rest of the step is starting the dev server
   and Cypress, and the coverage plugin merging coverage after every spec.
5. Vitest's istanbul provider instruments its own transform of the code and counts 1,406 lines
   (1,408 in Browser Mode) against the 1,343 of the other tools. The lines it does not reach are the ones the 5 not
   portable cases cover (the PDF viewer with pdf.js, the board's drag and drop) and `main.tsx`,
   which Vitest does not run.
6. Added after the other suites: median of 4 green runs so far (de97967, 9b4ff9c, d0227c9), 33
   to 52 s. The whole job includes installing Chromium with its system packages. The local time
   is the median of three runs, without Low Power Mode (9.8 to 10.1 s).

How the numbers were taken:

- **Local**: an Apple M4 (10 cores), Node 26, nothing else running, without coverage. Each time is
  the one the tool reports, median of three runs (TWD: `twd-cli run`; Playwright: its summary;
  Cypress: "All specs passed"; Vitest: its "Duration", 7.9 to 11.0 s). Starting the dev server and the tool adds about 1 s to TWD and
  Playwright and about 20 s to Cypress (`start-server-and-test`, then Cypress itself).
- **CI**: GitHub Actions `ubuntu-latest` (4 cores), Node 24, with coverage on for every tool
  (workflows in `.github/workflows`). The test step and the whole job are wall-clock times of the
  job's steps; the whole job includes checkout, install (and browser download), `vp check` and
  the coverage report. Each CI time is the median of every run since the suites were complete,
  all green: 16 runs of TWD, Playwright and Cypress on 13 commits (f757fdf to d0227c9) and 12 of
  Vitest on 9 (78cc45b to d0227c9). Test steps ranged from 28 to 47 s for Vitest, 51 s to
  1 min 08 s for TWD, 3 min 41 s to 5 min 29 s for Cypress and 4 min 43 s to 7 min 28 s for
  Playwright.
- **Production build**: `vp build` + `vp preview`, the way many teams run Playwright. TWD's Vite
  plugin only applies to `vp dev`, so for this row the build starts TWD by hand
  (`src/testing/twd-build.ts`, the manual setup in TWD's docs) when `VITE_TWD_BUILD` is set; a
  normal build leaves it out.

#### CPU seconds in CI

Wall clock depends on how many workers a tool uses; CPU seconds do not. Each workflow reads
`/proc/stat` before and after its test step (`.github/scripts/cpu-seconds.sh`) and writes the busy
CPU of the whole runner to the job summary: dev server, browser, workers and coverage all count.
For TWD the count starts before the dev server, which the others start inside their test step.
One run so far ([d454b76](https://github.com/BRIKEV/twd-backoffice-example/actions)), 4 cores,
coverage on:

| Tool                  |     Tests | CPU seconds | Wall clock | CPU per test | Cores busy on average |
| --------------------- | --------: | ----------: | ---------: | -----------: | --------------------: |
| Vitest                | 204 / 209 |          95 |       28 s |       0.47 s |                   3.4 |
| TWD                   |       209 |         124 |       69 s |       0.59 s |                   1.8 |
| Cypress               |       209 |         660 |      308 s |        3.2 s |                   2.1 |
| Playwright (1 worker) |       209 |       1,007 |      419 s |        4.8 s |                   2.4 |
| Vitest Browser Mode⁷  |       209 |         168 |       50 s |       0.80 s |                   3.4 |

7. From its first green run (PR #1). In that same run TWD used 66 CPU seconds, Vitest 128,
   Playwright 642 and Cypress 728: the numbers move between runners, so read them as a range
   until there are medians.

Playwright with one worker already keeps about 2.4 of the 4 cores busy (browser, dev server,
coverage), so more workers on this runner would gain less than the worker count suggests.

#### One test from the command line

The loop a developer repeats all day: one test, the dev server already running. Local, without
Low Power Mode, median of 5 runs after a warm-up:

| Tool                | Command                                            | Median |
| ------------------- | -------------------------------------------------- | -----: |
| Vitest (jsdom)      | `vp test run --project jsdom <file> -t "<test>"`   |  1.0 s |
| TWD                 | `twd-cli run --test "<suite > test>"`              |  1.1 s |
| Playwright          | `playwright test <file> -g "<test>"`               |  1.3 s |
| Vitest Browser Mode | `vp test run --project browser <file> -t "<test>"` |  1.8 s |
| Cypress             | `cypress run --spec <file>`, `.only`               |  3.1 s |

From the CLI they are close: twd-cli and Playwright start a headless browser, Vitest Browser Mode
a browser and its own Vite server. Cypress has no filter by test name, so the test was marked
`.only`. The loops most people use day to day were not timed: re-running from TWD's sidebar in the
tab already open, and Vitest's watch mode.

### Conclusions

![Where each tool sits: TWD and Vitest Browser Mode run in a real browser in under a minute, like Vitest's time, while Cypress and Playwright take minutes; Vitest runs in jsdom](docs/where-each-tool-sits.svg)

- **Vitest in jsdom is the fastest, because jsdom paints nothing**: no layout, no canvas, nothing
  to watch. Playwright and Cypress run every case in a real browser, and in CI take 5 to 6 times
  longer, in part because each test loads the whole app again. TWD runs every case in a real
  browser that you can watch and replay from the sidebar, in Vitest's time range rather than
  theirs: 58 s against 36 s in CI. Locally the gap to Vitest is wider (51 s against 8 s), because
  Vitest spreads the files over the machine's 10 cores while TWD runs them one after another in one
  tab; the more cores, the more Vitest gains.
- **Vitest Browser Mode is the fastest of the browser suites on the laptop**: all 209 in a real
  Chromium in 10 s, against TWD's 51 s, with 97.5 % coverage and the 5 cases jsdom could not run.
  Like jsdom, it renders the app afresh for each test without reloading the page and spreads the
  files over the cores; unlike jsdom, it lays out and paints. In CI, on 4 cores, its test step
  takes 44 s against 58 s for TWD (median of 4 runs so far): the gap closes when there are fewer
  cores to spread over. What it does not give is the app in your own dev server and tab while you work,
  which is where TWD runs.

![Laptop vs CI for the same 209 tests: Vitest 8 s on the laptop and 36 s in CI, Vitest Browser Mode 10 s and 44 s, TWD 51 s and 58 s](docs/laptop-vs-ci.svg)

- **The CI gap is larger than the local one.** On the laptop, without coverage, Cypress takes about
  2 times TWD's time and Playwright with its 5 workers about 2.2 times. In CI every tool runs with
  coverage on a 4-core runner; Playwright and Cypress save or merge coverage after every test or
  spec, and Playwright's template drops to one worker. How much of the gap each of those causes
  was not measured separately.
- **Against a production build, Playwright with parallel workers matches TWD.** With 5 workers it
  runs the suite in about 40 s (37 to 47 s), against 44 s for TWD on the same build; with one
  worker it takes 110 s. Every test loads the app again in Playwright, and a build, served as a few bundles instead of
  module by module, makes that load cheaper; workers then spread it out.
- **TWD's speed comes from running every test in one tab, and that is a trade-off.** The app loads
  once and every test runs in it, one after another: no new browser context per test, no
  parallel workers. The cost is shared state: a toast, a mock or a mounted screen can leak into
  the next test, and the tests here take care of it by hand (see
  [What is simpler in the other tools](#what-is-simpler-in-the-other-tools)). TWD has no option to
  run tests in random order, so this suite was never run shuffled to prove they are independent.
- **How each one scales as the suite grows.** TWD's time grows with the number of tests, in one tab;
  `twd-cli --shard` (beta) splits a run across CI jobs, and was not needed here. Playwright and
  Vitest split the work across the machine's cores, so a bigger runner makes them faster, and both
  can shard across CI jobs too. Cypress runs one spec at a time; running specs in parallel across
  machines goes through Cypress Cloud. Playwright with as many workers as the CI runner has cores,
  and sharded runs of any tool, were not measured.
- **All three browser tools can test every case of this app**, with the same coverage (97.7 to
  97.9 % of lines), no retries and no flaky test. Vitest ran 204 of the 209 cases, every run green;
  the 5 it cannot run need real layout (dnd-kit's drag and drop) or a canvas (pdf.js).
- **TWD needed nothing beyond its own setup.** Coverage, role queries, request waiting, component
  and module mocking and a running app are part of it. The others reached their result with extra
  work, listed below: a coverage fixture or plugin, Testing Library and a server starter
  (Cypress), jsdom polyfills and exported routes (Vitest), documents served through the network
  instead of mocked components (Playwright, Cypress), and workarounds for drag and drop and Radix
  selects.
- **Part of that extra work comes from where the suite started.** The tests were written for TWD
  first, in its idioms: components swapped with `twd.mockComponent`, requests awaited by name with
  `twd.waitForRequest`, modules stubbed with Sinon. Porting them meant reproducing those idioms in
  the other tools, which is where the request recorder (Playwright) and the served documents
  (Playwright, Cypress) come from. A suite written for Playwright or Cypress first would lean on
  their idioms instead, and the list would look different.
- **The others are simpler where isolation matters**: each test starts on a clean page or a fresh
  render, while TWD tests have to keep state from leaking between them. Playwright and Vitest run
  in parallel on one machine, which TWD does not. Vitest also mocks modules
  natively and downloads no browser; Playwright and Cypress remain the tools for end-to-end tests
  against a real backend, other browsers, and debugging with traces or recordings.
- **Limits of this study**: 8 CI runs of TWD, Playwright and Cypress and 4 of Vitest, one app, a
  suite first written for TWD and then ported (the ports are in the repo to review), and a repo
  maintained by TWD's team. Not measured: Playwright with one worker per CI core, sharded runs,
  the cost of coverage alone, and TWD in random order. The mocks sit at different layers: TWD's in
  a service worker and Playwright's and Cypress's in the browser's network handling, all after the
  app's own fetch; MSW in jsdom answers inside the Node process, so a CORS or service worker bug
  cannot fail a Vitest test. Here every call is same-origin through the dev proxy, so CORS is not
  exercised by any of the four. Playwright can shard across several CI
  machines to cut its time, at the cost of more runner minutes.

In short: to test a large app case by case with its API mocked, Vitest is the fastest but never
sees a real browser, Playwright and Cypress see one but take minutes in CI, and TWD gets the real,
visible browser in Vitest's time range, by giving up a fresh context per test and parallel
workers. For a few end-to-end flows against a real backend,
Playwright and Cypress are still the tools to use.

### What Playwright needed beyond its template

- **Coverage**: Playwright has no istanbul coverage. The app is served instrumented and an
  automatic fixture saves `window.__coverage__` after each test (`playwright/support/test.ts`),
  which every spec imports instead of `@playwright/test`.
- **No component or module mocking**: the document tests that swap the PDF viewer
  (`twd.mockComponent`) or stub the spreadsheet reader (Sinon) serve generated PDF and Excel files,
  or broken ones, through `page.route` instead, and run the real pdf.js and reader.
- **Drag and drop**: `locator.dragTo` does not move a dnd-kit card; the drags use `page.mouse`
  step by step. Keyboard moves wait for dnd-kit's screen reader announcement and one macrotask
  between keys, because Playwright sends keys back to back.
- **Waiting for requests**: there is no `waitForRequest` by name (Cypress has aliases, TWD has
  `twd.waitForRequest`), so the mock wrapper records the requests it answered and tests poll them
  (`expect.poll`).
- **Exact names**: Playwright's `name` matches a substring by default, so a few locators need
  `exact: true`.
- **CI**: Chromium and its system dependencies are installed on every run (46 to 73 s), as Playwright's
  CI guide advises instead of caching.

### What Cypress needed beyond its defaults

- **Role queries**: Cypress has no queries by role or label; its own advice is `data-cy`
  attributes in the app. Instead of changing the app, the specs use `@testing-library/cypress`,
  the same queries TWD uses.
- **Starting the app**: Cypress does not start a server; `start-server-and-test` does, as its docs
  suggest.
- **Coverage**: the official `@cypress/code-coverage` plugin, on the same instrumented dev server.
- **No component or module mocking**: the document tests serve generated or broken files through
  `cy.intercept`, as in Playwright.
- **Radix selects**: Cypress's `click` fires events without moving the pointer, and Radix ignores
  a click that ends where the list opened. A few options are picked with `.click('right')` or with
  the keyboard.
- **Drag and drop**: done with `.trigger()` and pointer events at coordinates from
  `getBoundingClientRect`. Keyboard moves needed nothing extra: Cypress's command queue leaves
  dnd-kit time between keys, as TWD's `userEvent` does.

### What Vitest needed beyond its defaults

The Vitest port (`vitest/`) is jsdom, [`@testing-library/react`](https://testing-library.com/docs/react-testing-library/intro),
`user-event`, `jest-dom` and [MSW](https://mswjs.io). The config is a `test` block in
`vite.config.ts`: Vite+ ships Vitest, so there was nothing else to install for the runner.

- **Rendering the app**: Vitest renders components, it does not open URLs. `src/app/router.tsx`
  now exports its `routes`, and a helper renders them in a memory router at the test's URL, with
  the providers `main.tsx` adds (`vitest/support/render.tsx`). Each test renders once, so a test
  that needs a second page gets there with clicks instead of another visit.
- **jsdom polyfills**: `matchMedia` for Sonner and `hasPointerCapture`, `scrollIntoView` and
  `ResizeObserver` for Radix (`vitest/setup.ts`). With them, Radix selects work with a plain
  click.
- **A mock helper** on MSW (`vitest/support/api.ts`), like the other ports: TWD's prefix URL
  matching, and the requests it answered, for the tests that check a body.
- **Toasts**: jsdom applies Sonner's CSS, and a toast starts at opacity 0, so toast checks wait
  with `waitFor` until it is visible.
- **Uploads**: `userEvent.upload` with `applyAccept: false`, as in TWD.
- **Component and module mocking is native**: `vi.mock` replaces the PDF viewer and `vi.spyOn`
  the spreadsheet reader, as TWD does. Neither Playwright nor Cypress could.

Not portable to jsdom, and skipped with the reason in the test:

- **Four drag and drop cases on the ticket board** (three with the mouse, one with the keyboard):
  jsdom has no layout, so every `getBoundingClientRect` is 0 × 0. dnd-kit never finds a column
  under the card and drops it outside the board; with the keyboard, every column sits at
  `left: 0`, so the arrows do not move it. Faking the layout was ruled out.
- **The PDF rendered with the real pdf.js**: it needs a canvas and a worker, which jsdom lacks.
  The other PDF cases mock the viewer, as TWD's do, and pass.

### What Vitest Browser Mode needed beyond the jsdom port

The Browser Mode port (`vitest-browser/`) started as a copy of the jsdom one: the same Testing
Library queries, `user-event` and MSW helper, run in Chromium through Vitest's Playwright provider
(the `browser` project in `vite.config.ts`). All 209 cases pass, the 5 jsdom could not run
included, with no change to them: dnd-kit's drags and keyboard moves and pdf.js work as in TWD.

- **MSW in the browser**: `msw/browser`'s worker instead of `msw/node`'s server, served by MSW's
  Vite plugin in `worker-only` mode. The sample PDF and Excel files load from Vitest's dev server
  instead of being served by MSW.
- **The app's CSS**: `renderApp` imports `src/index.css`, as `main.tsx` does. jsdom did not need
  it; in a browser, without it the board's columns stack and the keyboard moves go nowhere.
- **No jsdom polyfills**, and a desktop viewport: Vitest's default is a phone, which hides the
  app's sidebar.
- **Waiting for visibility**: Testing Library's `findBy` waits until an element exists, not until
  it is visible. Dialogs and toasts animate in a real browser, so about 240 checks became
  `waitFor(() => expect(…).toBeVisible())`, and the async timeout went from 1 to 5 seconds, as
  Playwright's `expect`. Browser Mode's own `expect.element` does this in one call; the port kept
  Testing Library to stay close to the jsdom one.
- **Radix selects in forms**: `user-event`'s simulated click opens them and closes them in the same
  gesture, as Cypress's did. Those selects use Browser Mode's own `userEvent`, which sends real
  input through Playwright.

### What is simpler in the other tools

Each test starts on a clean page (Playwright, Cypress) or a fresh render (Vitest), so state never
leaks from one test to the next (toasts, mocks, a mounted screen), which TWD tests have to take
care of.

### Install and CI setup

What each tool downloads besides its npm packages, and what that costs in the CI runs above (sizes
measured on macOS):

| Tool                | Downloads                                                   |   Size | In CI                                                                                |
| ------------------- | ----------------------------------------------------------- | -----: | ------------------------------------------------------------------------------------ |
| TWD                 | Chrome and Chrome headless shell (Puppeteer, for `twd-cli`) | 582 MB | Cached; restoring it takes 2 s                                                       |
| Playwright          | Chromium and Chromium headless shell                        | 583 MB | Installed with its system packages on every run, as its CI guide advises: 46 to 73 s |
| Cypress             | The Cypress app (it runs the specs in the runner's Chrome)  | 524 MB | Cached; the install step took 13 s with a cold cache and 3 s with a warm one         |
| Vitest              | Nothing: jsdom is an npm package                            |      – | Nothing to download or cache                                                         |
| Vitest Browser Mode | Chromium (Playwright, through Vitest's provider)            | 583 MB | Installed with its system packages on every run, as in the Playwright workflow       |

The browsers weigh the same; what differs is the setup around them. TWD and Cypress cache their
download between runs, Playwright reinstalls it. TWD and Cypress need the app served first:
the TWD workflow starts the dev server in the background, Cypress uses `start-server-and-test`;
Playwright's `webServer` option starts it.

### Beyond coverage

Two features of TWD that go past what this comparison measures, and what the other tools have
instead:

- **Contract testing**: `twd-cli` validates every mock the tests register against the API's
  OpenAPI 3.0 or 3.1 spec (`contracts` in `twd.config.json`) and puts the result in its run report
  and as a PR comment, so a mock that no longer matches the API fails the run. None of the other
  three has this; with them, a validator would have to be called from the mock helper. This
  repo uses it in `error` mode with `contracts/openapi.json`: the 669 mocks the suite registers
  are checked on every run. Turning it on caught three mocks that did not match the API (a
  failed refund answering with a refund instead of an error, and two writes answering with a
  bare `{ id }`); they are fixed in every port. Renaming one field of `Order` in the spec makes
  136 mocks fail and the run exit 1, while all 209 tests still pass.
  ([docs](https://twd.dev/contract-testing-setup))
- **Recording**: `twd-cli run --record` films each test as a clip at a readable pace without the
  sidebar, made for reviewing behaviour in a PR (with an action that records when a PR gets a
  label). It needs ffmpeg 8. Playwright and Cypress record video too, built in and with one line
  of config (`video: 'on'`, `video: true`), aimed at debugging; Playwright also has its trace
  viewer and Cypress its paid Test Replay. Recording is not unique to TWD; its review-oriented clips
  are. ([docs](https://twd.dev/recording)) Vitest in jsdom paints nothing, so there is no app to
  watch or record.

### Run from each tool's UI

**Anecdotal: one recorded run per tool, not a benchmark.** The numbers above are headless runs. In
day to day work many people run the suite from the tool's own UI instead, so each one was also
recorded running all 209 tests from it, on the same laptop, timed from the click to the last test:

| Tool       | UI                        |       Time | Headless, local |
| ---------- | ------------------------- | ---------: | --------------: |
| TWD        | sidebar, Run All          | 1 min 03 s |            51 s |
| Cypress    | `cypress open`, All Specs | 2 min 21 s |      1 min 45 s |
| Playwright | UI mode (`--ui`)          | 2 min 57 s |         1.9 min |

All 209 passed in each. This is one recorded run per tool, not a median, with the screen
recorder running, and the times moved a lot from one night to the next, so take them as
indicative only. All three were recorded the same day. A first
set, two nights earlier with the laptop more loaded, gave 1 min 07 s for TWD, 4 min 58 s for
Cypress and 7 min 31 s for Playwright: TWD barely moved between the two, the others did. TWD's sidebar
is how TWD always runs, so its time stays close to the headless one; Cypress and Playwright add their runner UI on
top of the browser. Vitest's UI (`vitest --ui`) lists results but renders no app, so it has no
row here.

## The app

### Stack

- [Vite+](https://viteplus.dev) (`vp`) for dev server, build, lint, format and type check
- React 19, React Router, axios; data is loaded with a 30-line `useRequest` hook, no data library
- [shadcn/ui](https://ui.shadcn.com) + Tailwind CSS v4
- react-hook-form + zod for forms
- pdf.js and read-excel-file for document previews
- `twd-js` for in-browser tests (with Sinon for module mocking), `twd-cli` to run them headless in CI
- Playwright and Cypress, with the same suite ported, for the comparison above
- `json-server` with `db.json` as a local API for demos, plus `mock-api/auth.cjs` for sign-in

### Structure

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

### Commands

```bash
vp install
vp run serve:dev   # local API on :3001 and the app on :5173 (TWD sidebar included)
vp dev             # the app alone; the tests mock every request
vp check           # format, lint (incl. twd-lint), type check
vp build

# CI flow
vp run dev:ci      # dev server with coverage instrumentation
vp run test:ci     # TWD tests headless
vp run collect:coverage:text

# Playwright (the same suite, for the comparison)
vp exec playwright install chromium
vp run test:playwright                 # starts its own dev server on :5174
vp run test:playwright:coverage        # instrumented, then:
vp run collect:coverage:playwright
PW_PREVIEW=1 vp run test:playwright    # against a production build

# Cypress (the same suite)
vp run test:cypress                    # starts its own dev server on :5178
vp run test:cypress:coverage           # instrumented, then:
vp run collect:coverage:cypress

# Vitest (the same suite, in jsdom)
vp test                                # or: vp run test:vitest:coverage

# TWD against a production build (twd-cli reads the url from twd.config.json: point it at :5177)
VITE_TWD_BUILD=1 vp build --outDir dist-twd
vp exec twd-js init dist-twd           # the plugin serves the mock worker only in vp dev
vp preview --outDir dist-twd --port 5177
```

### Coverage

`vp run dev:ci` serves code instrumented by `coverage-plugin.ts`, a small Vite plugin that runs
istanbul on the TSX as written, before oxc compiles it. `vite-plugin-istanbul` instruments the
compiled output and maps it back through source maps instead; oxc leaves lines that only close a
JSX call (`});`) unmapped, so whole components dropped out of the report.

### Features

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
