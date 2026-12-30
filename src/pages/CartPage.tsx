import { useState } from 'react'
import { Link } from 'react-router-dom'
import { CartItem } from '../components/CartDrawer'
import { useCart } from '../lib/cart'
import { days, digits, formatZip, money } from '../lib/format'
import { useQuote } from '../lib/quote'
import { useHead, useStore } from '../lib/store'

export function CartPage() {
  const store = useStore()
  const { lines } = useCart()
  const [zip, setZip] = useState('')
  const { quote, loading } = useQuote(lines, digits(zip).length === 8 ? digits(zip) : undefined)
  useHead({ title: `Carrinho | ${store.name}` })
  const cheapest = quote?.shipping.length ? Math.min(...quote.shipping.map(s => s.price)) : null
  const hasProblem = quote?.lines.some(l => l.problem)

  if (lines.length === 0) return (
    <div className="container empty empty--page">
      <h1 className="page-title">Seu carrinho está vazio</h1>
      <p className="muted">Que tal dar uma olhada nos nossos produtos?</p>
      <Link to="/produtos" className="btn btn--primary">Ver produtos</Link>
    </div>
  )

  return (
    <div className="container cart-page">
      <h1 className="page-title">Carrinho</h1>
      <div className="two-cols">
        <div className="panel">
          {(quote?.lines ?? []).map(l => <CartItem key={`${l.productId}:${l.variantId ?? ''}`} line={l} />)}
          {!quote && loading && <div className="sk sk--block" />}
        </div>
        <aside className="panel summary">
          <h2 className="summary__title">Resumo</h2>
          <div className="row-between"><span>Subtotal</span><strong>{money(quote?.subtotal ?? 0)}</strong></div>
          {quote?.needsShipping && (
            <div className="field">
              <label htmlFor="cart-zip">Estimar frete</label>
              <input id="cart-zip" inputMode="numeric" placeholder="CEP" value={zip} onChange={e => setZip(formatZip(e.target.value))} />
              {digits(zip).length === 8 && quote.shipping.map(s => (
                <div key={s.methodId} className="row-between small"><span>{s.name} <span className="muted">{days(s.minDays, s.maxDays)}</span></span><span>{s.price === 0 ? 'Grátis' : money(s.price)}</span></div>
              ))}
            </div>
          )}
          <div className="row-between summary__total"><span>Total</span><strong>{money((quote?.subtotal ?? 0) + (digits(zip).length === 8 && cheapest !== null ? cheapest : 0))}</strong></div>
          {hasProblem && <p className="error small">Ajuste os itens marcados antes de continuar.</p>}
          <Link to="/checkout" className={`btn btn--primary btn--block btn--lg${hasProblem ? ' is-disabled' : ''}`}>Finalizar compra</Link>
          <Link to="/produtos" className="btn btn--ghost btn--block">Continuar comprando</Link>
        </aside>
      </div>
    </div>
  )
}
