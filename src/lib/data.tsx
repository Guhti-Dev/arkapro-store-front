import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { ApiError } from './types'

export interface ApiResult { status: number; body: any }
export type Cache = Record<string, ApiResult>

const DataContext = createContext<{ cache: Cache }>({ cache: {} })

export function DataProvider({ cache, children }: { cache: Cache; children: ReactNode }) {
  return <DataContext.Provider value={{ cache }}>{children}</DataContext.Provider>
}

/** Chamada do navegador: passa pelo servidor da loja (/api → API de vendas). */
export async function api<T>(path: string, init?: { method?: string; body?: unknown }): Promise<T> {
  const r = await fetch(`/api${path}`, {
    method: init?.method ?? 'GET',
    headers: init?.body !== undefined ? { 'Content-Type': 'application/json' } : undefined,
    body: init?.body !== undefined ? JSON.stringify(init.body) : undefined,
    credentials: 'same-origin',
  })
  const text = await r.text()
  const body = text ? JSON.parse(text) : null
  if (!r.ok) throw Object.assign(new Error((body as ApiError)?.title || 'Algo deu errado. Tente de novo.'), { status: r.status, body })
  return body as T
}

export function errorMessage(e: unknown, fallback = 'Algo deu errado. Tente de novo.') {
  const body = (e as { body?: ApiError })?.body
  const field = body?.errors ? Object.values(body.errors)[0]?.[0] : undefined
  return field || body?.title || (e as Error)?.message || fallback
}

/**
 * Dados de um caminho da API. No servidor e na primeira tela, vêm da pré-carga (sem piscar);
 * ao navegar, busca no navegador. path = null não busca.
 */
export function useApi<T>(path: string | null) {
  const { cache } = useContext(DataContext)
  const cached = path !== null ? cache[path] : undefined
  const [state, setState] = useState<{ path: string | null; data?: T; error?: ApiError; loading: boolean }>(() =>
    cached ? { path, data: cached.status < 400 ? cached.body : undefined, error: cached.status >= 400 ? cached.body ?? { status: cached.status } : undefined, loading: false }
      : { path, loading: path !== null })

  const load = useCallback(async (p: string) => {
    setState(s => ({ ...s, path: p, loading: true }))
    try {
      const data = await api<T>(p)
      cache[p] = { status: 200, body: data }
      setState({ path: p, data, loading: false })
    } catch (e) {
      const err = (e as { body?: ApiError; status?: number })
      setState({ path: p, error: err.body ?? { status: err.status, title: (e as Error).message }, loading: false })
    }
  }, [cache])

  useEffect(() => {
    if (path === null) return
    const hit = cache[path]
    if (hit) {
      setState({ path, data: hit.status < 400 ? hit.body : undefined, error: hit.status >= 400 ? hit.body ?? { status: hit.status } : undefined, loading: false })
      return
    }
    void load(path)
  }, [path, cache, load])

  const stale = state.path !== path
  return {
    data: stale ? undefined : state.data,
    error: stale ? undefined : state.error,
    loading: stale ? path !== null : state.loading,
    reload: () => { if (path) { delete cache[path]; void load(path) } },
  }
}
