import { http, HttpResponse } from 'msw'
import { setupWorker } from 'msw/browser'

type Method = 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'

type MockOptions = {
  method: Method
  /** Path and query, e.g. `/api/orders?_page=1`. Matches as a prefix, like TWD's mock URLs. */
  url: string
  response?: unknown
  status?: number
  headers?: Record<string, string>
}

/** A request a mock answered: its URL and its parsed JSON body, if it had one. */
export type AnsweredRequest = { url: URL; body: unknown }

export const worker = setupWorker()

/** `/api/orders` matches `/api/orders` and `/api/orders?…`, not `/api/orders/1001`. */
const matches = (actual: URL, expected: string) => {
  const target = actual.pathname + actual.search
  if (!target.startsWith(expected)) return false
  const next = target.charAt(expected.length)
  return next === '' || next === '?' || next === '&' || next === '#'
}

const handlers = {
  GET: http.get,
  POST: http.post,
  PATCH: http.patch,
  PUT: http.put,
  DELETE: http.delete,
}

/**
 * Answers a request of the app with `response`, and returns the requests it answered so a test
 * can read their bodies or check none was sent. The newest mock for a URL wins, as in MSW.
 */
export const mockApi = ({ method, url, response, status = 200, headers = {} }: MockOptions) => {
  const calls: AnsweredRequest[] = []
  worker.use(
    handlers[method]('*', async ({ request }) => {
      const actual = new URL(request.url)
      // Returning nothing lets the next handler, an older mock, try the request.
      if (!matches(actual, url)) return undefined
      const text = await request.clone().text()
      calls.push({ url: actual, body: text ? JSON.parse(text) : undefined })
      if (response === undefined || status === 204)
        return new HttpResponse(null, { status, headers })
      return HttpResponse.json(response as never, { status, headers })
    }),
  )
  return calls
}
