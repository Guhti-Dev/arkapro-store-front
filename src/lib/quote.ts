import { useEffect, useState } from 'react'
import { api } from './data'
import type { CartLine, CartQuote } from './types'

/** Preços atuais do carrinho (e frete, com CEP) direto da API. */
export function useQuote(lines: CartLine[], zip?: string, enabled = true) {
  const [quote, setQuote] = useState<CartQuote | null>(null)
  const [loading, setLoading] = useState(false)
  const key = JSON.stringify([lines, zip])

  useEffect(() => {
    if (!enabled) return
    if (lines.length === 0) { setQuote({ lines: [], subtotal: 0, needsShipping: false, shipping: [] }); return }
    let alive = true
    setLoading(true)
    const t = setTimeout(() => {
      api<CartQuote>('/cart/quote', { method: 'POST', body: { lines, zip: zip || null } })
        .then(q => { if (alive) setQuote(q) })
        .catch(() => { /* mantém o último */ })
        .finally(() => { if (alive) setLoading(false) })
    }, 150)
    return () => { alive = false; clearTimeout(t) }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key, enabled])

  return { quote, loading }
}
