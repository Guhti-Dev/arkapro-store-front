import { useEffect, useState, type FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { api, errorMessage } from '../lib/data'
import { date, money } from '../lib/format'
import { useHead, useStore } from '../lib/store'
import type { Buyer, Order } from '../lib/types'

export function Account() {
  const store = useStore()
  const navigate = useNavigate()
  const [search] = useSearchParams()
  const back = search.get('voltar')
  const [buyer, setBuyer] = useState<Buyer | null | undefined>(undefined)
  const [orders, setOrders] = useState<Order[] | null>(null)
  const [email, setEmail] = useState('')
  const [code, setCode] = useState('')
  const [step, setStep] = useState<'email' | 'code'>('email')
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  useHead({ title: `Minha conta | ${store.name}` })

  useEffect(() => { api<Buyer>('/account').then(setBuyer).catch(() => setBuyer(null)) }, [])
  useEffect(() => { if (buyer) api<Order[]>('/account/orders').then(setOrders).catch(() => setOrders([])) }, [buyer])

  const requestCode = async (e: FormEvent) => {
    e.preventDefault(); setError(null); setBusy(true)
    try { await api('/account/code', { method: 'POST', body: { email } }); setStep('code') } catch (err) { setError(errorMessage(err)) } finally { setBusy(false) }
  }
  const verify = async (e: FormEvent) => {
    e.preventDefault(); setError(null); setBusy(true)
    try {
      const r = await api<{ buyer: Buyer }>('/account/verify', { method: 'POST', body: { email, code } })
      if (back && back.startsWith('/')) navigate(back); else setBuyer(r.buyer)
    } catch (err) { setError(errorMessage(err)) } finally { setBusy(false) }
  }
  const logout = async () => { await api('/account/logout', { method: 'POST', body: {} }).catch(() => {}); setBuyer(null); setOrders(null); setStep('email'); setCode('') }

  if (buyer === undefined) return <div className="container container--narrow"><div className="sk sk--block" /></div>

  if (!buyer) return (
    <div className="container auth">
      <div className="panel auth__box">
        <h1 className="page-title">Entrar</h1>
        <p className="muted">Sem senha: enviamos um código de 6 dígitos para o seu e-mail.</p>
        {step === 'email' ? (
          <form onSubmit={requestCode} className="fields fields--stack">
            <div className="field"><label htmlFor="email">E-mail</label><input id="email" type="email" required autoComplete="email" value={email} onChange={e => setEmail(e.target.value)} /></div>
            {error && <p className="alert alert--error">{error}</p>}
            <button className="btn btn--primary btn--block btn--lg" disabled={busy}>{busy ? 'Enviando…' : 'Receber código'}</button>
          </form>
        ) : (
          <form onSubmit={verify} className="fields fields--stack">
            <p className="small">Enviamos o código para <strong>{email}</strong>. <button type="button" className="link" onClick={() => setStep('email')}>Trocar e-mail</button></p>
            <div className="field"><label htmlFor="code">Código</label><input id="code" className="code-input" inputMode="numeric" autoComplete="one-time-code" maxLength={6} required value={code} onChange={e => setCode(e.target.value.replace(/\D/g, ''))} /></div>
            {error && <p className="alert alert--error">{error}</p>}
            <button className="btn btn--primary btn--block btn--lg" disabled={busy || code.length !== 6}>{busy ? 'Conferindo…' : 'Entrar'}</button>
            <button type="button" className="btn btn--ghost btn--block" disabled={busy} onClick={requestCode as never}>Reenviar código</button>
          </form>
        )}
      </div>
    </div>
  )

  return (
    <div className="container container--narrow account">
      <div className="row-between">
        <div><h1 className="page-title">Olá{buyer.name ? `, ${buyer.name.split(' ')[0]}` : ''}!</h1><p className="muted">{buyer.email}</p></div>
        <button className="btn btn--ghost" onClick={logout}>Sair</button>
      </div>
      <h2 className="section__title">Meus pedidos</h2>
      {orders === null ? <div className="sk sk--block" /> : orders.length === 0 ? (
        <div className="empty"><p>Você ainda não fez pedidos.</p><Link to="/produtos" className="btn btn--primary">Ver produtos</Link></div>
      ) : (
        <ul className="orders">
          {orders.map(o => (
            <li key={o.id}>
              <Link to={`/pedido/${o.id}`} className="order-row">
                <span><strong>#{o.number}</strong><span className="muted small"> · {date(o.createdAt)}</span></span>
                <span className={`status status--${o.status}`}>{o.statusLabel}</span>
                <strong>{money(o.total)}</strong>
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
