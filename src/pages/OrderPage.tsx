import { useEffect, useRef, useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { api, useApi } from '../lib/data'
import { dateTime, money } from '../lib/format'
import { paths } from '../lib/paths'
import { useHead, useStore } from '../lib/store'
import { STATUS_LABEL, type Order } from '../lib/types'
import { IconCheck } from '../components/Icons'
import { NotFound } from './NotFound'

const FLOW = ['AwaitingPayment', 'Paid', 'Preparing', 'Shipped', 'Delivered']

export function OrderPage() {
  const { id = '' } = useParams()
  const [search] = useSearchParams()
  const token = search.get('t')
  const store = useStore()
  const { data, error, reload } = useApi<Order>(paths.order(id, token))
  const [order, setOrder] = useState<Order | undefined>(data)
  const confirmed = useRef(false)
  useEffect(() => setOrder(data), [data])
  useHead({ title: order ? `Pedido #${order.number} | ${store.name}` : `Pedido | ${store.name}`, status: error?.status === 404 ? 404 : undefined })

  // Voltou do pagamento: confere na hora e depois acompanha por 1 minuto
  useEffect(() => {
    if (!order || order.status !== 'AwaitingPayment' || confirmed.current) return
    confirmed.current = true
    api<Order>(`/orders/${id}/confirm`, { method: 'POST', body: { token, slug: search.get('slug'), transactionNsu: search.get('transaction_nsu') } })
      .then(setOrder).catch(() => {})
    let n = 0
    const t = setInterval(() => { if (++n > 12) clearInterval(t); else reload() }, 5000)
    return () => clearInterval(t)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [order?.status])

  if (error) return <NotFound message="Pedido não encontrado. Confira o link do e-mail ou entre na sua conta." />
  if (!order) return <div className="container"><div className="sk sk--block" /></div>

  const canceled = order.status === 'Canceled'
  const current = FLOW.indexOf(order.status)
  return (
    <div className="container container--narrow order">
      {order.status === 'Paid' && <div className="alert alert--success"><IconCheck /> Pagamento confirmado! Obrigado pela compra.</div>}
      <h1 className="page-title">Pedido #{order.number}</h1>
      <p className="muted">Feito em {dateTime(order.createdAt)} · {order.customerName}</p>

      {canceled ? (
        <div className="alert alert--error">Pedido cancelado.{order.events.find(e => e.status === 'Canceled')?.note ? ` ${order.events.find(e => e.status === 'Canceled')?.note}` : ''}</div>
      ) : (
        <ol className="timeline">
          {FLOW.map((s, i) => {
            const event = [...order.events].reverse().find(e => e.status === s)
            return (
              <li key={s} className={i <= current ? 'is-done' : ''}>
                <span className="timeline__dot">{i <= current ? <IconCheck width={14} height={14} /> : null}</span>
                <span className="timeline__label">{STATUS_LABEL[s]}</span>
                {event && <span className="timeline__date">{dateTime(event.createdAt)}</span>}
              </li>
            )
          })}
        </ol>
      )}

      {order.status === 'AwaitingPayment' && order.checkoutUrl && (
        <div className="panel center">
          <p>Ainda não recebemos o pagamento. Se você já pagou, aguarde alguns instantes.</p>
          <a className="btn btn--primary btn--lg" href={order.checkoutUrl}>Pagar agora · {money(order.total)}</a>
        </div>
      )}
      {order.trackingCode && (
        <div className="panel">
          <strong>Código de rastreio:</strong> {order.trackingCode}
          {order.trackingUrl && <> · <a href={order.trackingUrl} target="_blank" rel="noreferrer">Rastrear entrega</a></>}
        </div>
      )}

      <div className="panel">
        <h2 className="summary__title">Itens</h2>
        <ul className="summary__items">
          {order.items.map((it, i) => (
            <li key={i}>
              <span className="summary__thumb">{it.imageUrl && <img src={it.imageUrl} alt="" width={56} height={56} />}<em>{it.quantity}</em></span>
              <span className="summary__name">{it.name}{it.variantName && <small className="muted">{it.variantName}</small>}</span>
              <span>{money(it.total)}</span>
            </li>
          ))}
        </ul>
        <div className="row-between"><span>Subtotal</span><span>{money(order.subtotal)}</span></div>
        <div className="row-between"><span>Entrega{order.shippingName ? ` (${order.shippingName})` : ''}</span><span>{order.shippingPrice === 0 ? 'Grátis' : money(order.shippingPrice)}</span></div>
        <div className="row-between summary__total"><span>Total</span><strong>{money(order.total)}</strong></div>
      </div>

      {order.address?.street && (
        <div className="panel">
          <h2 className="summary__title">Entrega</h2>
          <p>{order.address.street}, {order.address.number}{order.address.complement ? ` — ${order.address.complement}` : ''}<br />{order.address.district} · {order.address.city}/{order.address.state} · CEP {order.address.zip}</p>
        </div>
      )}
      <div className="center"><Link to="/produtos" className="btn btn--ghost">Continuar comprando</Link></div>
    </div>
  )
}
