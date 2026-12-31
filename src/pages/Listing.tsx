import { Link, useParams, useSearchParams } from 'react-router-dom'
import { CardSkeleton, ProductCard } from '../components/ProductCard'
import { useApi } from '../lib/data'
import { paths } from '../lib/paths'
import { useHead, useStore } from '../lib/store'
import type { Paged, ProductCard as Card } from '../lib/types'
import { NotFound } from './NotFound'
import { RichHtml, richTextToPlain } from '../lib/richText'

const SORTS = [
  ['', 'Mais recentes'], ['featured', 'Destaques'], ['price-asc', 'Menor preço'], ['price-desc', 'Maior preço'], ['name', 'Nome (A-Z)'],
]

export function Listing() {
  const store = useStore()
  const { slug } = useParams()
  const [search, setSearch] = useSearchParams()
  const category = slug ? store.categories.find(c => c.slug === slug) : undefined
  const q = search.get('q')
  const sale = search.get('sale') === '1'
  const { data, loading } = useApi<Paged<Card>>(slug && !category ? null : paths.listing(search, slug))

  const title = category?.name ?? (q ? `Busca: “${q}”` : sale ? 'Ofertas' : 'Todos os produtos')
  useHead({ title: `${title} | ${store.name}`, description: richTextToPlain(category?.description).slice(0, 160) || undefined, status: slug && !category ? 404 : undefined })
  if (slug && !category) return <NotFound />

  const set = (key: string, value: string | null) => {
    const next = new URLSearchParams(search)
    if (value) next.set(key, value); else next.delete(key)
    if (key !== 'page') next.delete('page')
    setSearch(next)
  }
  const page = data?.page ?? 1
  const pages = data ? Math.max(1, Math.ceil(data.total / data.pageSize)) : 1

  return (
    <div className="container listing">
      <nav className="breadcrumb" aria-label="Você está em"><Link to="/">Início</Link><span>/</span>{category ? <><Link to="/produtos">Produtos</Link><span>/</span><span>{category.name}</span></> : <span>{title}</span>}</nav>
      <div className="listing__head">
        <div>
          <h1 className="page-title">{title}</h1>
          <RichHtml value={category?.description} className="muted listing__desc" />
        </div>
        <span className="muted small">{data ? `${data.total} produto${data.total === 1 ? '' : 's'}` : '\u00a0'}</span>
      </div>
      <div className="listing__bar">
        <div className="chips" role="list">
          <Link to="/produtos" className={`chip${!category && !sale ? ' is-active' : ''}`}>Todos</Link>
          {store.categories.map(c => <Link key={c.id} to={`/categoria/${c.slug}`} className={`chip${c.id === category?.id ? ' is-active' : ''}`}>{c.name}</Link>)}
        </div>
        <div className="listing__filters">
          <label className="toggle"><input type="checkbox" checked={sale} onChange={e => set('sale', e.target.checked ? '1' : null)} /> Só ofertas</label>
          <select value={search.get('sort') ?? ''} onChange={e => set('sort', e.target.value || null)} aria-label="Ordenar">
            {SORTS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
          </select>
        </div>
      </div>
      {!loading && data?.items.length === 0 ? (
        <div className="empty"><p>Nenhum produto encontrado.</p><Link to="/produtos" className="btn btn--outline">Ver todos os produtos</Link></div>
      ) : (
        <div className="grid grid--listing">{loading ? <CardSkeleton count={8} /> : data?.items.map((p, i) => <ProductCard key={p.id} product={p} priority={i < 4} />)}</div>
      )}
      {pages > 1 && (
        <nav className="pagination" aria-label="Páginas">
          <button className="btn btn--ghost" disabled={page <= 1} onClick={() => set('page', String(page - 1))}>Anterior</button>
          <span>Página {page} de {pages}</span>
          <button className="btn btn--ghost" disabled={page >= pages} onClick={() => set('page', String(page + 1))}>Próxima</button>
        </nav>
      )}
    </div>
  )
}
