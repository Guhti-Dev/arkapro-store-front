import { useEffect, useState, type FormEvent, type ReactNode } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router-dom'
import { useCart } from '../lib/cart'
import { mediaUrl, menuHref, useStore } from '../lib/store'
import { CartDrawer } from './CartDrawer'
import { RichHtml } from '../lib/richText'
import { IconBag, IconClose, IconFacebook, IconInstagram, IconMenu, IconSearch, IconTiktok, IconUser, IconWhatsApp, IconYoutube } from './Icons'

export function Layout({ children }: { children: ReactNode }) {
  const store = useStore()
  const a = store.config.appearance ?? {}
  const { count, setOpen } = useCart()
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [q, setQ] = useState('')
  const [scrolled, setScrolled] = useState(false)
  const navigate = useNavigate()
  const location = useLocation()

  useEffect(() => { setMenuOpen(false); setSearchOpen(false) }, [location.pathname, location.search])
  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 8)
    window.addEventListener('scroll', onScroll, { passive: true })
    return () => window.removeEventListener('scroll', onScroll)
  }, [])

  const search = (e: FormEvent) => {
    e.preventDefault()
    if (q.trim()) navigate(`/produtos?q=${encodeURIComponent(q.trim())}`)
  }
  const menu = store.config.menu?.length ? store.config.menu : [{ label: 'Produtos', type: 'all' }]
  const logo = mediaUrl(store, a.logo, 'medium')
  const whatsapp = store.whatsApp ? `https://wa.me/55${store.whatsApp.replace(/\D/g, '').replace(/^55/, '')}` : null

  return (
    <>
      {store.preview && <div className="preview-bar">Pré-visualização do rascunho · só você está vendo esta versão</div>}
      {a.announcement && (
        <div className="announcement">{a.announcementLink ? <Link to={a.announcementLink}>{a.announcement}</Link> : a.announcement}</div>
      )}
      <header className={`header${scrolled ? ' header--scrolled' : ''}`}>
        <div className="container header__row">
          <button className="icon-btn header__burger" aria-label="Abrir menu" onClick={() => setMenuOpen(true)}><IconMenu /></button>
          <Link to="/" className="header__logo" aria-label={store.name}>
            {logo ? <img src={logo} alt={store.name} /> : <span>{store.name}</span>}
          </Link>
          <form className="header__search" onSubmit={search} role="search">
            <IconSearch />
            <input value={q} onChange={e => setQ(e.target.value)} placeholder="O que você procura?" aria-label="Buscar produtos" />
          </form>
          <div className="header__actions">
            <button className="icon-btn header__search-btn" aria-label="Buscar" onClick={() => setSearchOpen(s => !s)}><IconSearch /></button>
            <Link to="/conta" className="icon-btn" aria-label="Minha conta"><IconUser /></Link>
            <button className="icon-btn cart-btn" aria-label={`Carrinho com ${count} itens`} onClick={() => setOpen(true)}>
              <IconBag />{count > 0 && <span className="cart-btn__count">{count > 99 ? '99+' : count}</span>}
            </button>
          </div>
        </div>
        {searchOpen && (
          <form className="container mobile-search" onSubmit={search} role="search">
            <input autoFocus value={q} onChange={e => setQ(e.target.value)} placeholder="O que você procura?" aria-label="Buscar produtos" />
            <button className="btn btn--primary btn--sm" type="submit">Buscar</button>
          </form>
        )}
        <nav className="nav" aria-label="Categorias">
          <div className="container nav__row">
            {menu.map((item, i) => (
              <NavLink key={i} to={menuHref(item)} end={item.type === 'home'} className={({ isActive }) => `nav__link${isActive && item.type !== 'sale' ? ' is-active' : ''}${item.type === 'sale' ? ' nav__link--sale' : ''}`}>
                {item.label}
              </NavLink>
            ))}
          </div>
        </nav>
      </header>

      <div className={`drawer drawer--left${menuOpen ? ' is-open' : ''}`} aria-hidden={!menuOpen}>
        <div className="drawer__backdrop" onClick={() => setMenuOpen(false)} />
        <aside className="drawer__panel">
          <div className="drawer__head"><strong>{store.name}</strong><button className="icon-btn" aria-label="Fechar" onClick={() => setMenuOpen(false)}><IconClose /></button></div>
          <nav className="drawer__nav">
            {menu.map((item, i) => <Link key={i} to={menuHref(item)}>{item.label}</Link>)}
            <hr />
            <Link to="/conta">Minha conta e pedidos</Link>
            {store.config.pages?.map(p => <Link key={p.slug} to={`/pagina/${p.slug}`}>{p.title}</Link>)}
          </nav>
        </aside>
      </div>

      <CartDrawer />
      <main className="main">{children}</main>
      <Footer whatsapp={whatsapp} />
      {whatsapp && store.config.footer?.showWhatsApp !== false && (
        <a className="whatsapp-float" href={whatsapp} target="_blank" rel="noreferrer" aria-label="Falar no WhatsApp"><IconWhatsApp width={28} height={28} /></a>
      )}
    </>
  )
}

function Footer({ whatsapp }: { whatsapp: string | null }) {
  const store = useStore()
  const f = store.config.footer ?? {}
  const socials = [
    { url: f.instagram, icon: <IconInstagram />, label: 'Instagram' }, { url: f.facebook, icon: <IconFacebook />, label: 'Facebook' },
    { url: f.tiktok, icon: <IconTiktok />, label: 'TikTok' }, { url: f.youtube, icon: <IconYoutube />, label: 'YouTube' },
  ].filter(s => s.url)
  return (
    <footer className="footer">
      <div className="container footer__grid">
        <div>
          <div className="footer__brand">{store.name}</div>
          <RichHtml value={f.about} className="footer__about" />
          {socials.length > 0 && <div className="footer__socials">{socials.map(s => <a key={s.label} href={s.url} target="_blank" rel="noreferrer" aria-label={s.label}>{s.icon}</a>)}</div>}
        </div>
        <div>
          <h4>Loja</h4>
          <Link to="/produtos">Todos os produtos</Link>
          {store.categories.slice(0, 6).map(c => <Link key={c.id} to={`/categoria/${c.slug}`}>{c.name}</Link>)}
        </div>
        <div>
          <h4>Ajuda</h4>
          <Link to="/conta">Meus pedidos</Link>
          {store.config.pages?.map(p => <Link key={p.slug} to={`/pagina/${p.slug}`}>{p.title}</Link>)}
        </div>
        <div>
          <h4>Atendimento</h4>
          {whatsapp && <a href={whatsapp} target="_blank" rel="noreferrer">WhatsApp</a>}
          {store.contactEmail && <a href={`mailto:${store.contactEmail}`}>{store.contactEmail}</a>}
          {store.contactPhone && <span>{store.contactPhone}</span>}
          {store.address && <span className="footer__muted">{store.address}</span>}
        </div>
      </div>
      <div className="container footer__bottom">
        {f.showPayments !== false && (
          <div className="footer__payments" aria-label="Formas de pagamento"><span className="pay-chip">Pix</span><span className="pay-chip">Cartão de crédito</span></div>
        )}
        <span>© {new Date().getFullYear()} {store.name} · Loja criada com ArkaPro</span>
      </div>
    </footer>
  )
}
