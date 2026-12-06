/** json-server 0.17 list parameters: pagination, sort, full-text search and field filters. */
type ListQuery = {
  page: number
  limit: number
  sort?: string
  order?: 'asc' | 'desc'
  search?: string
  filters?: Record<string, string | number | undefined>
}

export const listQuery = ({ page, limit, sort, order, search, filters = {} }: ListQuery) => {
  const params = new URLSearchParams({ _page: String(page), _limit: String(limit) })
  if (sort) params.set('_sort', sort)
  if (order) params.set('_order', order)
  if (search) params.set('q', search)
  for (const [key, value] of Object.entries(filters)) {
    if (value !== undefined && value !== '' && value !== 'all') params.set(key, String(value))
  }
  return params.toString()
}

/** Reads a page number from the URL: anything missing or invalid is page 1. */
export const readPage = (params: URLSearchParams) => Math.max(1, Number(params.get('page')) || 1)
