import { createContext, useContext, useEffect, type ReactNode } from 'react'
import type { Store } from './types'

const StoreContext = createContext<Store | null>(null)

export function StoreProvider({ store, children }: { store: Store; children: ReactNode }) {
  return <StoreContext.Provider value={store}>{children}</StoreContext.Provider>
}

export function useStore() {
  const s = useContext(StoreContext)
  if (!s) throw new Error('useStore fora do StoreProvider')
  return s
}

/** URL de uma imagem do visual (chave do R2/disco). size troca o tamanho (thumb | medium | large). */
export function mediaUrl(store: Store, key?: string | null, size?: 'thumb' | 'medium' | 'large') {
  if (!key) return undefined
  const k = size ? key.replace(/-(thumb|medium|large)\.webp$/, `-${size}.webp`) : key
  return `${store.mediaBaseUrl}/${k}`
}

/** Link de um item de menu ou botão. */
export function menuHref(item: { type: string; target?: string }) {
  switch (item.type) {
    case 'home': return '/'
    case 'all': return '/produtos'
    case 'sale': return '/produtos?sale=1'
    case 'category': return `/categoria/${item.target ?? ''}`
    case 'page': return `/pagina/${item.target ?? ''}`
    default: return item.target || '/'
  }
}

// ── Título e descrição da página (servidor coleta; navegador atualiza o <title>) ──

export interface HeadData { title?: string; description?: string; image?: string; status?: number }
const HeadContext = createContext<HeadData>({})
export const HeadProvider = HeadContext.Provider

export function useHead(data: HeadData) {
  const head = useContext(HeadContext)
  if (typeof window === 'undefined') Object.assign(head, Object.fromEntries(Object.entries(data).filter(([, v]) => v !== undefined)))
  useEffect(() => { if (data.title) document.title = data.title }, [data.title])
}
