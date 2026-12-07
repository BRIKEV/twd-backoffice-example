import type { Page, Request } from '@playwright/test'

type MockOptions = {
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  /** Path and query, e.g. `/api/orders?_page=1`. Matches as a prefix, like TWD's mock URLs. */
  url: string
  response?: unknown
  status?: number
  headers?: Record<string, string>
}

/** `/api/orders` matches `/api/orders` and `/api/orders?…`, not `/api/orders/1001`. */
const matches = (actual: URL, expected: string) => {
  const target = actual.pathname + actual.search
  if (!target.startsWith(expected)) return false
  const next = target.charAt(expected.length)
  return next === '' || next === '?' || next === '&' || next === '#'
}

/**
 * Answers a request of the app with `response`, and returns the requests it answered so a test
 * can read their bodies or check none was sent. The newest mock for a URL wins.
 */
export const mockApi = async (
  page: Page,
  { method, url, response, status = 200, headers = {} }: MockOptions,
) => {
  const calls: Request[] = []
  await page.route(
    (actual) => matches(actual, url),
    async (route) => {
      if (route.request().method() !== method) return route.fallback()
      calls.push(route.request())
      if (response === undefined || status === 204) {
        await route.fulfill({ status, headers })
      } else {
        await route.fulfill({ status, json: response, headers })
      }
    },
  )
  return calls
}
