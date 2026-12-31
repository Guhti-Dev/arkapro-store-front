import { useEffect, useMemo, useState, type FormEvent } from 'react'
import { Link, useParams } from 'react-router-dom'
import { ProductCard } from '../components/ProductCard'
import { useCart } from '../lib/cart'
import { useApi } from '../lib/data'
import { days, discount, digits, formatZip, money } from '../lib/format'
import { paths } from '../lib/paths'
import { useQuote } from '../lib/quote'
import { useHead, useStore } from '../lib/store'
import type { Product } from '../lib/types'
import { IconCheck, IconChevronDown } from '../components/Icons'
import { NotFound } from './NotFound'
import { RichHtml, richTextToPlain } from '../lib/richText'

export function ProductPage() {
  const { slug = '' } = useParams()
  const store = useStore()
  const { data: p, error, loading } = useApi<Product>(paths.product(slug))
  const { add } = useCart()
  const [variantId, setVariantId] = useState<string | null>(null)
  const [qty, setQty] = useState(1)
  const [image, setImage] = useState(0)
  const [needVariant, setNeedVariant] = useState(false)

  useEffect(() => { setVariantId(null); setQty(1); setImage(0); setNeedVariant(false) }, [slug])
  useHead({
    title: p ? `${p.name} | ${store.name}` : undefined,
    description: richTextToPlain(p?.description).slice(0, 160) || undefined,
    image: p?.images[0]?.url,
    status: error?.status === 404 ? 404 : undefined,
  })

  const variant = p?.variants.find(v => v.id === variantId)
  const price = variant?.price ?? p?.price ?? 0
  const compareAt = variant ? variant.compareAtPrice : p?.compareAtPrice
  const off = discount(price, compareAt)

  if (error?.status === 404) return <NotFound message="Este produto não está mais disponível." />
  if (loading || !p) return <div className="container product"><div className="product__gallery"><div className="sk sk--square" /></div><div className="product__info"><div className="sk sk--line" /><div className="sk sk--line short" /></div></div>

  const buy = () => {
    if (p.variants.length > 0 && !variant) { setNeedVariant(true); return }
    add({ productId: p.id, variantId: variant?.id ?? null, quantity: qty })
  }
  const images = p.images.length ? p.images : [{ url: '', thumbUrl: '', largeUrl: '', alt: p.name, width: 1, height: 1 }]

  return (
    <div className="container">
      <nav className="breadcrumb" aria-label="Você está em">
        <Link to="/">Início</Link><span>/</span>
        {p.categorySlug ? <><Link to={`/categoria/${p.categorySlug}`}>{p.categoryName}</Link><span>/</span></> : null}
        <span>{p.name}</span>
      </nav>
      <div className="product">
        <div className="product__gallery">
          <div className="product__thumbs">
            {p.images.length > 1 && p.images.map((img, i) => (
              <button key={i} className={i === image ? 'is-active' : ''} onClick={() => setImage(i)} aria-label={`Foto ${i + 1}`}><img src={img.thumbUrl} alt="" width={80} height={80} /></button>
            ))}
          </div>
          <div className="product__main-img">
            {images[image].url ? <img src={images[image].largeUrl || images[image].url} alt={images[image].alt} width={images[image].width} height={images[image].height} /> : <div className="card__placeholder">{p.name[0]}</div>}
            {off > 0 && <span className="badge badge--sale">-{off}%</span>}
          </div>
        </div>
        <div className="product__info">
          {p.categoryName && <span className="eyebrow">{p.categoryName}</span>}
          <h1 className="product__title">{p.name}</h1>
          <div className="price price--lg">
            {off > 0 && <span className="price__old">{money(compareAt!)}</span>}
            <span className="price__now">{money(price)}</span>
            {off > 0 && <span className="badge badge--soft">Economize {money(compareAt! - price)}</span>}
          </div>
          <p className="muted small">Pague com Pix ou cartão de crédito.</p>

          {p.variants.length > 0 && (
            <div className="variants">
              <div className="variants__label">{p.optionName || 'Opção'}: <strong>{variant?.name ?? 'escolha'}</strong></div>
              <div className="variants__list">
                {p.variants.map(v => (
                  <button key={v.id} className={`variant${v.id === variantId ? ' is-active' : ''}`} disabled={!v.available} onClick={() => { setVariantId(v.id); setNeedVariant(false) }}>{v.name}</button>
                ))}
              </div>
              {needVariant && <p className="error small">Escolha {(p.optionName || 'uma opção').toLowerCase()} antes de adicionar.</p>}
            </div>
          )}

          <div className="buy">
            <div className="qty qty--lg" role="group" aria-label="Quantidade">
              <button onClick={() => setQty(q => Math.max(1, q - 1))} aria-label="Diminuir">−</button>
              <span>{qty}</span>
              <button onClick={() => setQty(q => Math.min(999, q + 1))} aria-label="Aumentar">+</button>
            </div>
            <button className="btn btn--primary btn--lg buy__btn" onClick={buy}>Adicionar ao carrinho</button>
          </div>

          <ul className="perks">
            <li><IconCheck width={18} height={18} /> Compra segura, pagamento processado pelo gateway da loja</li>
            <li><IconCheck width={18} height={18} /> Troca ou devolução em até 7 dias após o recebimento</li>
          </ul>

          {p.kind === 'Physical' && <ShippingCalculator productId={p.id} variantId={variant?.id ?? (p.variants[0]?.id ?? null)} qty={qty} />}

          {p.description && (
            <details className="accordion" open>
              <summary>Descrição<IconChevronDown /></summary>
              <RichHtml value={p.description} className="prose" />
            </details>
          )}
        </div>
      </div>

      {p.related.length > 0 && (
        <section className="section">
          <div className="section__head"><h2 className="section__title">Você também pode gostar</h2></div>
          <div className="grid">{p.related.slice(0, 4).map(r => <ProductCard key={r.id} product={r} />)}</div>
        </section>
      )}
    </div>
  )
}

function ShippingCalculator({ productId, variantId, qty }: { productId: string; variantId: string | null; qty: number }) {
  const [zip, setZip] = useState('')
  const [asked, setAsked] = useState<string | null>(null)
  const lines = useMemo(() => [{ productId, variantId, quantity: qty }], [productId, variantId, qty])
  const { quote, loading } = useQuote(lines, asked ?? undefined, asked !== null)
  const submit = (e: FormEvent) => { e.preventDefault(); if (digits(zip).length === 8) setAsked(digits(zip)) }
  return (
    <div className="ship-calc">
      <form onSubmit={submit} className="ship-calc__form">
        <label htmlFor="zip">Calcular frete e prazo</label>
        <div className="input-group">
          <input id="zip" inputMode="numeric" placeholder="00000-000" value={zip} onChange={e => setZip(formatZip(e.target.value))} />
          <button className="btn btn--outline" type="submit">OK</button>
        </div>
        <a className="small muted" href="https://buscacepinter.correios.com.br/app/endereco/index.php" target="_blank" rel="noreferrer">Não sei meu CEP</a>
      </form>
      {asked && (loading && !quote ? <div className="sk sk--line" /> : (
        <ul className="ship-calc__list">
          {quote?.shipping.length ? quote.shipping.map(s => (
            <li key={s.methodId}><span>{s.name}<small className="muted"> {days(s.minDays, s.maxDays)}</small></span><strong>{s.price === 0 ? 'Grátis' : money(s.price)}</strong></li>
          )) : <li className="muted">Sem entrega para este CEP.</li>}
        </ul>
      ))}
    </div>
  )
}
