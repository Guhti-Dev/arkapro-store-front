import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { useCart } from '../lib/cart'
import { api, errorMessage } from '../lib/data'
import { days, digits, formatDocument, formatPhone, formatZip, money } from '../lib/format'
import { useQuote } from '../lib/quote'
import { useHead, useStore } from '../lib/store'
import type { Address, Buyer, CheckoutResult } from '../lib/types'

const UFS = ['AC', 'AL', 'AP', 'AM', 'BA', 'CE', 'DF', 'ES', 'GO', 'MA', 'MT', 'MS', 'MG', 'PA', 'PB', 'PR', 'PE', 'PI', 'RJ', 'RN', 'RS', 'RO', 'RR', 'SC', 'SP', 'SE', 'TO']
const emptyAddress: Address = { zip: '', street: '', number: '', complement: '', district: '', city: '', state: '' }

export function Checkout() {
  const store = useStore()
  const navigate = useNavigate()
  const { lines, clear } = useCart()
  const [buyer, setBuyer] = useState<Buyer | null>(null)
  const [form, setForm] = useState({ name: '', email: '', phone: '', document: '', notes: '', createAccount: false })
  const [address, setAddress] = useState<Address>(emptyAddress)
  const [methodId, setMethodId] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [sending, setSending] = useState(false)
  const idem = useRef<string>('')
  useHead({ title: `Finalizar compra | ${store.name}` })

  const zip = digits(address.zip)
  const { quote, loading } = useQuote(lines, zip.length === 8 ? zip : undefined)
  const method = quote?.shipping.find(s => s.methodId === methodId)
  const total = (quote?.subtotal ?? 0) + (method?.price ?? 0)

  // Comprador logado: preenche com os dados da conta
  useEffect(() => {
    api<Buyer>('/account').then(b => {
      setBuyer(b)
      setForm(f => ({ ...f, name: f.name || b.name || '', email: b.email, phone: f.phone || (b.phone ? formatPhone(b.phone) : ''), document: f.document || (b.document ? formatDocument(b.document) : '') }))
      if (b.lastAddress) setAddress(a => a.zip ? a : { ...emptyAddress, ...b.lastAddress, zip: formatZip(b.lastAddress!.zip || '') })
    }).catch(() => {})
  }, [])

  // CEP completo → busca o endereço (ViaCEP) e escolhe a entrega mais barata
  useEffect(() => {
    if (zip.length !== 8) return
    let alive = true
    fetch(`https://viacep.com.br/ws/${zip}/json/`).then(r => r.json()).then(d => {
      if (!alive || d.erro) return
      setAddress(a => ({ ...a, street: a.street || d.logradouro || '', district: a.district || d.bairro || '', city: d.localidade || a.city, state: d.uf || a.state }))
    }).catch(() => {})
    return () => { alive = false }
  }, [zip])
  useEffect(() => {
    if (!quote?.shipping.length) { setMethodId(null); return }
    if (!quote.shipping.some(s => s.methodId === methodId)) setMethodId([...quote.shipping].sort((a, b) => a.price - b.price)[0].methodId)
  }, [quote, methodId])

  const valid = useMemo(() => quote?.lines.filter(l => !l.problem) ?? [], [quote])

  if (lines.length === 0) return (
    <div className="container empty empty--page"><h1 className="page-title">Seu carrinho está vazio</h1><Link to="/produtos" className="btn btn--primary">Ver produtos</Link></div>
  )

  const submit = async (e: FormEvent) => {
    e.preventDefault()
    setError(null)
    if (quote?.lines.some(l => l.problem)) { setError('Ajuste os itens do carrinho antes de finalizar.'); return }
    if (quote?.needsShipping && !method) { setError('Informe o CEP e escolha a forma de entrega.'); return }
    if (method?.needsAddress && (!address.street || !address.number || !address.district || !address.city || !address.state)) { setError('Preencha o endereço de entrega.'); return }
    if (!idem.current) idem.current = crypto.randomUUID()
    setSending(true)
    try {
      const result = await api<CheckoutResult>('/checkout', {
        method: 'POST',
        body: {
          lines, name: form.name, email: form.email, phone: digits(form.phone) || null, document: digits(form.document) || null,
          shippingMethodId: method?.methodId ?? '00000000-0000-0000-0000-000000000000',
          address: quote?.needsShipping ? { ...address, zip } : null, notes: form.notes || null,
          createAccount: form.createAccount, idempotencyKey: idem.current,
        },
      })
      clear()
      if (result.checkoutUrl) window.location.href = result.checkoutUrl
      else navigate(`/pedido/${result.orderId}?t=${result.accessToken}`)
    } catch (err) {
      idem.current = ''
      setError(errorMessage(err))
      setSending(false)
    }
  }

  const f = (key: keyof typeof form) => ({ value: form[key] as string, onChange: (e: { target: { value: string } }) => setForm(s => ({ ...s, [key]: e.target.value })) })
  const a = (key: keyof Address) => ({ value: address[key] ?? '', onChange: (e: { target: { value: string } }) => setAddress(s => ({ ...s, [key]: e.target.value })) })

  return (
    <div className="container checkout">
      <h1 className="page-title">Finalizar compra</h1>
      <form className="two-cols" onSubmit={submit} noValidate>
        <div className="checkout__steps">
          <section className="panel">
            <h2 className="step"><span>1</span> Seus dados</h2>
            {buyer
              ? <p className="muted small">Comprando como <strong>{buyer.email}</strong>.</p>
              : <p className="muted small">Já comprou aqui? <Link to="/conta?voltar=/checkout">Entre na sua conta</Link> ou continue como convidado.</p>}
            <div className="fields">
              <div className="field field--full"><label htmlFor="name">Nome completo</label><input id="name" required autoComplete="name" {...f('name')} /></div>
              <div className="field"><label htmlFor="email">E-mail</label><input id="email" type="email" required autoComplete="email" disabled={!!buyer} {...f('email')} /></div>
              <div className="field"><label htmlFor="phone">Celular (WhatsApp)</label><input id="phone" inputMode="tel" autoComplete="tel" value={form.phone} onChange={e => setForm(s => ({ ...s, phone: formatPhone(e.target.value) }))} /></div>
              <div className="field"><label htmlFor="doc">CPF ou CNPJ <span className="muted">(opcional)</span></label><input id="doc" inputMode="numeric" value={form.document} onChange={e => setForm(s => ({ ...s, document: formatDocument(e.target.value) }))} /></div>
            </div>
            {!buyer && (
              <label className="check"><input type="checkbox" checked={form.createAccount} onChange={e => setForm(s => ({ ...s, createAccount: e.target.checked }))} /> Criar uma conta para acompanhar meus pedidos (sem senha: você entra com um código no e-mail)</label>
            )}
          </section>

          {quote?.needsShipping !== false && (
            <section className="panel">
              <h2 className="step"><span>2</span> Entrega</h2>
              <div className="fields">
                <div className="field"><label htmlFor="zip">CEP</label><input id="zip" inputMode="numeric" autoComplete="postal-code" value={address.zip} onChange={e => setAddress(s => ({ ...s, zip: formatZip(e.target.value) }))} placeholder="00000-000" /></div>
              </div>
              {zip.length === 8 && (
                <div className="options" role="radiogroup" aria-label="Forma de entrega">
                  {loading && !quote?.shipping.length && <div className="sk sk--line" />}
                  {quote?.shipping.map(s => (
                    <label key={s.methodId} className={`option${s.methodId === methodId ? ' is-active' : ''}`}>
                      <input type="radio" name="shipping" checked={s.methodId === methodId} onChange={() => setMethodId(s.methodId)} />
                      <span className="option__main"><strong>{s.name}</strong><span className="muted small">{days(s.minDays, s.maxDays)}{s.instructions ? ` · ${s.instructions}` : ''}</span></span>
                      <strong>{s.price === 0 ? 'Grátis' : money(s.price)}</strong>
                    </label>
                  ))}
                  {quote && quote.shipping.length === 0 && <p className="error small">Não entregamos neste CEP.</p>}
                </div>
              )}
              {method?.needsAddress && (
                <div className="fields">
                  <div className="field field--full"><label htmlFor="street">Rua</label><input id="street" autoComplete="address-line1" {...a('street')} /></div>
                  <div className="field"><label htmlFor="number">Número</label><input id="number" {...a('number')} /></div>
                  <div className="field"><label htmlFor="complement">Complemento</label><input id="complement" autoComplete="address-line2" {...a('complement')} /></div>
                  <div className="field"><label htmlFor="district">Bairro</label><input id="district" {...a('district')} /></div>
                  <div className="field"><label htmlFor="city">Cidade</label><input id="city" autoComplete="address-level2" {...a('city')} /></div>
                  <div className="field"><label htmlFor="state">Estado</label>
                    <select id="state" {...a('state')}><option value="">UF</option>{UFS.map(u => <option key={u}>{u}</option>)}</select>
                  </div>
                </div>
              )}
            </section>
          )}

          <section className="panel">
            <h2 className="step"><span>{quote?.needsShipping === false ? 2 : 3}</span> Pagamento</h2>
            <p className="muted small">Ao confirmar, você vai para a página segura de pagamento da loja (Pix ou cartão). Depois volta aqui para acompanhar o pedido.</p>
            <div className="field field--full"><label htmlFor="notes">Observações <span className="muted">(opcional)</span></label><textarea id="notes" rows={2} maxLength={1000} {...f('notes')} /></div>
          </section>
        </div>

        <aside className="panel summary summary--sticky">
          <h2 className="summary__title">Resumo do pedido</h2>
          <ul className="summary__items">
            {valid.map(l => (
              <li key={`${l.productId}:${l.variantId ?? ''}`}>
                <span className="summary__thumb">{l.imageUrl && <img src={l.imageUrl} alt="" width={56} height={56} />}<em>{l.quantity}</em></span>
                <span className="summary__name">{l.name}{l.variantName && <small className="muted">{l.variantName}</small>}</span>
                <span>{money(l.total)}</span>
              </li>
            ))}
          </ul>
          <div className="row-between"><span>Subtotal</span><span>{money(quote?.subtotal ?? 0)}</span></div>
          {quote?.needsShipping && <div className="row-between"><span>Entrega</span><span>{method ? (method.price === 0 ? 'Grátis' : money(method.price)) : '—'}</span></div>}
          <div className="row-between summary__total"><span>Total</span><strong>{money(total)}</strong></div>
          {error && <p className="alert alert--error" role="alert">{error}</p>}
          <button className="btn btn--primary btn--block btn--lg" disabled={sending || !quote}>{sending ? 'Gerando pagamento…' : 'Ir para o pagamento'}</button>
          <p className="muted small center">🔒 Seus dados são usados só para este pedido.</p>
        </aside>
      </form>
    </div>
  )
}
