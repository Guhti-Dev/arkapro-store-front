import { Link } from 'react-router-dom'
import { useCart } from '../lib/cart'
import { money } from '../lib/format'
import { useQuote } from '../lib/quote'
import type { QuoteLine } from '../lib/types'
import { IconBag, IconClose, IconTrash } from './Icons'

export function CartDrawer() {
  const { lines, open, setOpen } = useCart()
  const { quote, loading } = useQuote(lines, undefined, open)
  const valid = quote?.lines.filter(l => !l.problem) ?? []

  return (
    <div className={`drawer drawer--right${open ? ' is-open' : ''}`} aria-hidden={!open}>
      <div className="drawer__backdrop" onClick={() => setOpen(false)} />
      <aside className="drawer__panel" aria-label="Carrinho">
        <div className="drawer__head">
          <strong>Seu carrinho</strong>
          <button className="icon-btn" aria-label="Fechar carrinho" onClick={() => setOpen(false)}><IconClose /></button>
        </div>
        {lines.length === 0 ? (
          <div className="empty">
            <IconBag width={48} height={48} />
            <p>Seu carrinho está vazio.</p>
            <Link to="/produtos" className="btn btn--primary" onClick={() => setOpen(false)}>Ver produtos</Link>
          </div>
        ) : (
          <>
            <div className="drawer__body">
              {(quote?.lines ?? []).map(l => <CartItem key={`${l.productId}:${l.variantId ?? ''}`} line={l} compact onNavigate={() => setOpen(false)} />)}
              {!quote && loading && <div className="sk sk--block" />}
            </div>
            <div className="drawer__foot">
              <div className="row-between"><span>Subtotal</span><strong>{money(quote?.subtotal ?? 0)}</strong></div>
              <p className="muted small">Frete e prazo calculados no próximo passo.</p>
              <Link to="/checkout" className={`btn btn--primary btn--block${valid.length === 0 ? ' is-disabled' : ''}`} onClick={() => setOpen(false)}>Finalizar compra</Link>
              <Link to="/carrinho" className="btn btn--ghost btn--block" onClick={() => setOpen(false)}>Ver carrinho</Link>
            </div>
          </>
        )}
      </aside>
    </div>
  )
}

export function CartItem({ line, compact, onNavigate }: { line: QuoteLine; compact?: boolean; onNavigate?: () => void }) {
  const { setQuantity, remove } = useCart()
  return (
    <div className={`cart-item${line.problem ? ' cart-item--problem' : ''}${compact ? ' cart-item--compact' : ''}`}>
      <Link to={`/produto/${line.slug}`} className="cart-item__img" onClick={onNavigate}>
        {line.imageUrl ? <img src={line.imageUrl} alt="" width={96} height={96} /> : <span />}
      </Link>
      <div className="cart-item__info">
        <Link to={`/produto/${line.slug}`} className="cart-item__name" onClick={onNavigate}>{line.name}</Link>
        {line.variantName && <span className="muted small">{line.variantName}</span>}
        {line.problem && <span className="error small">{line.problem}</span>}
        <div className="cart-item__row">
          <div className="qty" role="group" aria-label="Quantidade">
            <button onClick={() => setQuantity(line.productId, line.variantId, line.quantity - 1)} aria-label="Diminuir">−</button>
            <span>{line.quantity}</span>
            <button onClick={() => setQuantity(line.productId, line.variantId, line.quantity + 1)} aria-label="Aumentar">+</button>
          </div>
          <strong>{money(line.total)}</strong>
        </div>
      </div>
      <button className="icon-btn cart-item__remove" aria-label="Remover" onClick={() => remove(line.productId, line.variantId)}><IconTrash width={18} height={18} /></button>
    </div>
  )
}
