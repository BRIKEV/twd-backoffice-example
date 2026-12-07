type MockOptions = {
  method: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  /** Path and query, e.g. `/api/orders?_page=1`. Matches as a prefix, like TWD's mock URLs. */
  url: string
  response?: unknown
  status?: number
  headers?: Record<string, string>
}

const escape = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')

/**
 * Answers a request of the app with `response` under the alias `alias`, so a test can
 * `cy.wait('@alias')` for it, read its body or count the calls with `cy.get('@alias.all')`.
 * `/api/orders` matches `/api/orders` and `/api/orders?…`, not `/api/orders/1001`. The newest
 * intercept for a URL wins.
 */
export const mockApi = (
  alias: string,
  { method, url, response, status = 200, headers = {} }: MockOptions,
) =>
  cy
    .intercept(
      { method, url: new RegExp(`^https?://[^/]+${escape(url)}([?&#].*)?$`) },
      { statusCode: status, body: response, headers },
    )
    .as(alias)
