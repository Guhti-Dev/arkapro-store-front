import { useEffect } from 'react'
import { Route, Routes, useLocation } from 'react-router-dom'
import { Layout } from './components/Layout'
import { CartProvider } from './lib/cart'
import { StoreProvider } from './lib/store'
import type { Store } from './lib/types'
import { Account } from './pages/Account'
import { CartPage } from './pages/CartPage'
import { Checkout } from './pages/Checkout'
import { CustomPage } from './pages/CustomPage'
import { Home } from './pages/Home'
import { Listing } from './pages/Listing'
import { NotFound } from './pages/NotFound'
import { OrderPage } from './pages/OrderPage'
import { ProductPage } from './pages/ProductPage'

function ScrollTop() {
  const { pathname } = useLocation()
  useEffect(() => { window.scrollTo(0, 0) }, [pathname])
  return null
}

export function App({ store }: { store: Store }) {
  return (
    <StoreProvider store={store}>
      <CartProvider storeId={store.id}>
        <ScrollTop />
        <Layout>
          <Routes>
            <Route path="/" element={<Home />} />
            <Route path="/produtos" element={<Listing />} />
            <Route path="/categoria/:slug" element={<Listing />} />
            <Route path="/produto/:slug" element={<ProductPage />} />
            <Route path="/carrinho" element={<CartPage />} />
            <Route path="/checkout" element={<Checkout />} />
            <Route path="/pedido/:id" element={<OrderPage />} />
            <Route path="/conta" element={<Account />} />
            <Route path="/pagina/:slug" element={<CustomPage />} />
            <Route path="*" element={<NotFound />} />
          </Routes>
        </Layout>
      </CartProvider>
    </StoreProvider>
  )
}

/** Loja fechada (rascunho, pausada) ou endereço sem loja. */
export function Closed({ storeName }: { storeName?: string }) {
  return (
    <div className="closed">
      <div>
        <h1>{storeName ?? 'Loja não encontrada'}</h1>
        <p>{storeName ? 'Estamos preparando novidades. Volte em breve!' : 'Confira o endereço digitado.'}</p>
      </div>
    </div>
  )
}
