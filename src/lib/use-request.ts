import { useEffect, useState, type DependencyList } from 'react'

type Result<T> = { key: string; depsKey: string; data?: T; error?: unknown }

type Options = {
  /**
   * Keep showing the previous data while `deps` change, e.g. a list that stays on screen while the
   * next page or filter loads. Off by default, so a detail page never shows the record it came from.
   */
  keepPrevious?: boolean
}

/**
 * Loads data when the component mounts and again whenever `deps` change. `reload` repeats the
 * request, keeping the current data on screen; `setData` replaces the data with what a write
 * returned, without asking the server again.
 */
export function useRequest<T>(
  request: (signal: AbortSignal) => Promise<T>,
  deps: DependencyList,
  { keepPrevious = false }: Options = {},
) {
  const [reloads, setReloads] = useState(0)
  const [result, setResult] = useState<Result<T>>()
  const depsKey = JSON.stringify(deps)
  const key = `${depsKey}#${reloads}`

  useEffect(() => {
    const controller = new AbortController()
    request(controller.signal).then(
      (data) => setResult({ key, depsKey, data }),
      (error: unknown) => {
        if (!controller.signal.aborted) setResult({ key, depsKey, error })
      },
    )
    return () => controller.abort()
    // `key` stands for `deps` and `reloads`: it changes exactly when they do.
    // oxlint-disable-next-line react-hooks/exhaustive-deps
  }, [key])

  const isLoading = result?.key !== key
  const isCurrent = result?.depsKey === depsKey
  return {
    data: isCurrent || keepPrevious ? result?.data : undefined,
    error: isLoading ? undefined : result?.error,
    isLoading,
    reload: () => setReloads((count) => count + 1),
    setData: (data: T) => setResult({ key, depsKey, data }),
  }
}
