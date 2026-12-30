import { Link } from 'react-router-dom'
import { discount, money } from '../lib/format'
import { useStore } from '../lib/store'
import type { ProductCard as Card } from '../lib/types'

export function ProductCard({ product, priority = false }: { product: Card; priority?: boolean }) {
  const store = useStore()
  const off = discount(product.price, product.compareAtPrice)
  const style = store.config.appearance?.productCard || 'minimal'
  return (
    <Link to={`/produto/${product.slug}`} className={`card card--${style}`}>
      <div className="card__media">
        {product.imageUrl
          ? <img src={product.imageUrl} alt={product.name} loading={priority ? 'eager' : 'lazy'} width={800} height={800} />
          : <div className="card__placeholder">{product.name.slice(0, 1)}</div>}
        {product.hoverImageUrl && <img className="card__hover" src={product.hoverImageUrl} alt="" loading="lazy" width={800} height={800} />}
        {off > 0 && <span className="badge badge--sale">-{off}%</span>}
      </div>
      <div className="card__body">
        <h3 className="card__name">{product.name}</h3>
        <div className="price">
          {off > 0 && <span className="price__old">{money(product.compareAtPrice!)}</span>}
          <span className="price__now">{money(product.price)}</span>
        </div>
      </div>
    </Link>
  )
}

export function CardSkeleton({ count = 4 }: { count?: number }) {
  return <>{Array.from({ length: count }, (_, i) => <div key={i} className="card card--skeleton"><div className="card__media sk" /><div className="sk sk--line" /><div className="sk sk--line short" /></div>)}</>
}
