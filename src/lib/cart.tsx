import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'
import type { CartLine } from './types'

interface CartState {
  lines: CartLine[]
  count: number
  open: boolean
  setOpen: (open: boolean) => void
  add: (line: CartLine) => void
  setQuantity: (productId: string, variantId: string | null | undefined, quantity: number) => void
  remove: (productId: string, variantId: string | null | undefined) => void
  clear: () => void
}

const CartContext = createContext<CartState | null>(null)
const same = (a: CartLine, productId: string, variantId?: string | null) => a.productId === productId && (a.variantId ?? null) === (variantId ?? null)

/** Carrinho no navegador (localStorage por loja). Os preços sempre vêm da API na hora. */
export function CartProvider({ storeId, children }: { storeId: string; children: ReactNode }) {
  const key = `arka-cart:${storeId}`
  const [lines, setLines] = useState<CartLine[]>([])
  const [open, setOpen] = useState(false)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    try { setLines(JSON.parse(localStorage.getItem(key) || '[]')) } catch { setLines([]) }
    setReady(true)
  }, [key])
  useEffect(() => { if (ready) localStorage.setItem(key, JSON.stringify(lines)) }, [key, lines, ready])

  const add = useCallback((line: CartLine) => {
    setLines(ls => {
      const found = ls.find(l => same(l, line.productId, line.variantId))
      if (found) return ls.map(l => l === found ? { ...l, quantity: Math.min(999, l.quantity + line.quantity) } : l)
      return [...ls, line].slice(-50)
    })
    setOpen(true)
  }, [])
  const setQuantity = useCallback((productId: string, variantId: string | null | undefined, quantity: number) =>
    setLines(ls => quantity <= 0 ? ls.filter(l => !same(l, productId, variantId)) : ls.map(l => same(l, productId, variantId) ? { ...l, quantity: Math.min(999, quantity) } : l)), [])
  const remove = useCallback((productId: string, variantId: string | null | undefined) => setLines(ls => ls.filter(l => !same(l, productId, variantId))), [])
  const clear = useCallback(() => setLines([]), [])

  const value = useMemo(() => ({ lines, count: lines.reduce((s, l) => s + l.quantity, 0), open, setOpen, add, setQuantity, remove, clear }),
    [lines, open, add, setQuantity, remove, clear])
  return <CartContext.Provider value={value}>{children}</CartContext.Provider>
}

export function useCart() {
  const c = useContext(CartContext)
  if (!c) throw new Error('useCart fora do CartProvider')
  return c
}
