import type { Block, Json, Store } from './types'

/** Caminhos da API usados no servidor (pré-carga) e nas páginas: precisam ser idênticos. */
export const paths = {
  store: '',
  product: (slug: string) => `/products/${encodeURIComponent(slug)}`,
  order: (id: string, token?: string | null) => `/orders/${id}${token ? `?t=${encodeURIComponent(token)}` : ''}`,

  /** Listagem: só os parâmetros que a API entende, em ordem fixa. */
  products(params: { category?: string | null; q?: string | null; sort?: string | null; sale?: boolean; featured?: boolean; page?: number; pageSize?: number; ids?: string[] }) {
    const s = new URLSearchParams()
    if (params.category) s.set('category', params.category)
    if (params.q) s.set('q', params.q)
    if (params.sort) s.set('sort', params.sort)
    if (params.sale) s.set('sale', 'true')
    if (params.featured) s.set('featured', 'true')
    if (params.page && params.page > 1) s.set('page', String(params.page))
    if (params.pageSize) s.set('pageSize', String(params.pageSize))
    if (params.ids?.length) s.set('ids', params.ids.join(','))
    const q = s.toString()
    return `/products${q ? `?${q}` : ''}`
  },

  /** Listagem das telas /produtos e /categoria/:slug, a partir da URL. */
  listing(search: URLSearchParams, category?: string) {
    return paths.products({
      category, q: search.get('q'), sort: search.get('sort'), sale: search.get('sale') === '1',
      page: Number(search.get('page') || 1), pageSize: 24,
    })
  },

  /** Produtos de um bloco "products" da vitrine. */
  block(settings: Json, store: Store) {
    const limit = Math.min(Math.max(Number(settings.limit) || 8, 1), 24)
    switch (settings.source) {
      case 'sale': return paths.products({ sale: true, pageSize: limit })
      case 'category': {
        const cat = store.categories.find(c => c.id === settings.category)
        return paths.products({ category: cat?.slug ?? settings.category, pageSize: limit })
      }
      case 'newest': return paths.products({ sort: 'newest', pageSize: limit })
      default: return paths.products({ featured: true, sort: 'featured', pageSize: limit })
    }
  },
}

/** Caminhos que uma lista de blocos precisa. */
export function blockPaths(blocks: Block[] | undefined, store: Store): string[] {
  return (blocks ?? []).filter(b => !b.hidden && b.type === 'products').map(b => paths.block(b.settings, store))
}
