import axios, { isAxiosError } from 'axios'

export const http = axios.create({ baseURL: '/api' })

/** A page of a list endpoint, with the total from json-server's X-Total-Count header. */
export type Page<T> = { items: T[]; total: number }

export const getPage = async <T>(url: string, signal?: AbortSignal): Promise<Page<T>> => {
  const response = await http.get<T[]>(url, { signal })
  return { items: response.data, total: Number(response.headers['x-total-count'] ?? 0) }
}

export const isNotFound = (error: unknown) => isAxiosError(error) && error.response?.status === 404
