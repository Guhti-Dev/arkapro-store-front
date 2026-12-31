import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useApi } from '../lib/data'
import { paths } from '../lib/paths'
import { mediaUrl, useStore } from '../lib/store'
import type { Block, Json, Paged, ProductCard as Card } from '../lib/types'
import { BenefitIcon, IconChevronDown, IconChevronLeft, IconChevronRight, IconStar } from './Icons'
import { CardSkeleton, ProductCard } from './ProductCard'
import { RichHtml } from '../lib/richText'

export function Blocks({ blocks }: { blocks?: Block[] }) {
  // data-s: o CSS gerado (styleCompiler) acha a seção por aqui
  return <>{(blocks ?? []).filter(b => !b.hidden).map((b, i) => (
    <div key={b.id} data-s={b.id} className="blk"><BlockView block={b} first={i === 0} /></div>
  ))}</>
}

function BlockView({ block, first }: { block: Block; first: boolean }) {
  const s = block.settings ?? {}
  switch (block.type) {
    case 'hero': return <Hero s={s} first={first} />
    case 'benefits': return <Benefits s={s} />
    case 'categories': return <Categories s={s} />
    case 'products': return <Products s={s} />
    case 'textImage': return <TextImage s={s} />
    case 'banner': return <Banner s={s} />
    case 'testimonials': return <Testimonials s={s} />
    case 'faq': return <Faq s={s} />
    case 'video': return <Video s={s} />
    case 'richText': return <RichText s={s} />
    default: return null
  }
}

function SmartLink({ to, className, children }: { to?: string; className?: string; children: React.ReactNode }) {
  if (!to) return <span className={className}>{children}</span>
  return /^https?:/.test(to) ? <a href={to} className={className} target="_blank" rel="noreferrer">{children}</a> : <Link to={to} className={className}>{children}</Link>
}

function Hero({ s, first }: { s: Json; first: boolean }) {
  const store = useStore()
  const slides: Json[] = s.slides ?? []
  const [index, setIndex] = useState(0)
  const [paused, setPaused] = useState(false)
  useEffect(() => {
    if (!s.autoplay || slides.length < 2 || paused) return
    const t = setInterval(() => setIndex(i => (i + 1) % slides.length), 6000)
    return () => clearInterval(t)
  }, [s.autoplay, slides.length, paused])
  if (slides.length === 0) return null
  const go = (d: number) => setIndex(i => (i + d + slides.length) % slides.length)

  return (
    <section className={`hero hero--${s.height || 'large'}`} onMouseEnter={() => setPaused(true)} onMouseLeave={() => setPaused(false)} aria-roledescription="carrossel">
      {slides.map((slide, i) => {
        const img = mediaUrl(store, slide.image, 'large')
        const mobile = mediaUrl(store, slide.mobileImage || slide.image, 'medium')
        return (
          <div key={i} className={`hero__slide hero__slide--${slide.theme || 'light'} hero__slide--${slide.align || 'left'}${i === index ? ' is-active' : ''}`} aria-hidden={i !== index}>
            {img ? (
              <picture>
                <source media="(max-width: 700px)" srcSet={mobile} />
                <img src={img} alt="" loading={first && i === 0 ? 'eager' : 'lazy'} fetchPriority={first && i === 0 ? 'high' : 'auto'} />
              </picture>
            ) : <div className="hero__fallback" />}
            <div className="container hero__content">
              {slide.title && (first && i === 0 ? <h1 className="hero__title">{slide.title}</h1> : <h2 className="hero__title">{slide.title}</h2>)}
              {slide.subtitle && <p className="hero__subtitle">{slide.subtitle}</p>}
              {slide.buttonText && <SmartLink to={slide.buttonLink || '/produtos'} className="btn btn--hero">{slide.buttonText}</SmartLink>}
            </div>
          </div>
        )
      })}
      {slides.length > 1 && (
        <>
          <button className="hero__arrow hero__arrow--prev" onClick={() => go(-1)} aria-label="Anterior"><IconChevronLeft /></button>
          <button className="hero__arrow hero__arrow--next" onClick={() => go(1)} aria-label="Próximo"><IconChevronRight /></button>
          <div className="hero__dots">{slides.map((_, i) => <button key={i} className={i === index ? 'is-active' : ''} onClick={() => setIndex(i)} aria-label={`Slide ${i + 1}`} />)}</div>
        </>
      )}
    </section>
  )
}

function Benefits({ s }: { s: Json }) {
  const items: Json[] = s.items ?? []
  if (!items.length) return null
  return (
    <section className="benefits">
      <div className="container benefits__row">
        {items.map((it, i) => (
          <div key={i} className="benefit"><BenefitIcon name={it.icon} /><div><strong>{it.title}</strong>{it.text && <span>{it.text}</span>}</div></div>
        ))}
      </div>
    </section>
  )
}

function SectionHead({ title, buttonText, buttonLink }: { title?: string; buttonText?: string; buttonLink?: string }) {
  if (!title && !buttonText) return null
  return (
    <div className="section__head">
      {title && <h2 className="section__title">{title}</h2>}
      {buttonText && <SmartLink to={buttonLink || '/produtos'} className="section__link">{buttonText} →</SmartLink>}
    </div>
  )
}

function Categories({ s }: { s: Json }) {
  const store = useStore()
  const items: Json[] = s.items?.length ? s.items : store.categories.map(c => ({ category: c.id }))
  const cats = items.map(it => ({ it, cat: store.categories.find(c => c.id === it.category) })).filter(x => x.cat)
  if (!cats.length) return null
  return (
    <section className="section container">
      <SectionHead title={s.title} />
      <div className={`cats cats--${s.style || 'card'}`}>
        {cats.map(({ it, cat }) => (
          <Link key={cat!.id} to={`/categoria/${cat!.slug}`} className="cat">
            <div className="cat__img">{it.image ? <img src={mediaUrl(store, it.image, 'medium')} alt="" loading="lazy" /> : <span>{cat!.name.slice(0, 1)}</span>}</div>
            <span className="cat__name">{it.label || cat!.name}</span>
          </Link>
        ))}
      </div>
    </section>
  )
}

function Products({ s }: { s: Json }) {
  const store = useStore()
  const { data, loading } = useApi<Paged<Card>>(paths.block(s, store))
  const items = data?.items ?? []
  const track = useRef<HTMLDivElement>(null)
  if (!loading && items.length === 0) return null
  const scroll = (d: number) => track.current?.scrollBy({ left: d * track.current.clientWidth * 0.8, behavior: 'smooth' })
  const carousel = s.layout === 'carousel'
  return (
    <section className="section container">
      <SectionHead title={s.title} buttonText={s.buttonText} buttonLink={s.buttonLink} />
      <div className="rail">
        {carousel && <button className="rail__arrow rail__arrow--prev" onClick={() => scroll(-1)} aria-label="Anterior"><IconChevronLeft /></button>}
        <div ref={track} className={carousel ? 'grid grid--carousel' : 'grid'}>
          {loading ? <CardSkeleton count={4} /> : items.map(p => <ProductCard key={p.id} product={p} />)}
        </div>
        {carousel && <button className="rail__arrow rail__arrow--next" onClick={() => scroll(1)} aria-label="Próximo"><IconChevronRight /></button>}
      </div>
    </section>
  )
}

function TextImage({ s }: { s: Json }) {
  const store = useStore()
  const img = mediaUrl(store, s.image, 'large')
  return (
    <section className="section container">
      <div className={`text-image text-image--${s.imageSide || 'right'}${img ? '' : ' text-image--noimg'}`}>
        {img && <div className="text-image__img"><img src={img} alt="" loading="lazy" /></div>}
        <div className="text-image__text">
          {s.title && <h2 className="section__title">{s.title}</h2>}
          <RichHtml value={s.text} className="prose" />
          {s.buttonText && <SmartLink to={s.buttonLink} className="btn btn--outline">{s.buttonText}</SmartLink>}
        </div>
      </div>
    </section>
  )
}

function Banner({ s }: { s: Json }) {
  const store = useStore()
  const img = mediaUrl(store, s.image, 'large')
  return (
    <section className="section container">
      <SmartLink to={s.buttonLink} className={`banner banner--${s.theme || 'light'}`}>
        {img && <img src={img} alt="" loading="lazy" />}
        <div className="banner__content">
          {s.title && <h2>{s.title}</h2>}
          {s.text && <p>{s.text}</p>}
          {s.buttonText && <span className="btn btn--hero">{s.buttonText}</span>}
        </div>
      </SmartLink>
    </section>
  )
}

function Testimonials({ s }: { s: Json }) {
  const items: Json[] = s.items ?? []
  if (!items.length) return null
  return (
    <section className="section section--surface">
      <div className="container">
        <SectionHead title={s.title} />
        <div className="testimonials">
          {items.map((t, i) => (
            <figure key={i} className="testimonial">
              <div className="stars" aria-label={`${t.rating ?? 5} de 5 estrelas`}>{[1, 2, 3, 4, 5].map(n => <IconStar key={n} width={16} height={16} filled={n <= (t.rating ?? 5)} />)}</div>
              <blockquote>“{t.text}”</blockquote>
              <figcaption>{t.name}</figcaption>
            </figure>
          ))}
        </div>
      </div>
    </section>
  )
}

function Faq({ s }: { s: Json }) {
  const items: Json[] = s.items ?? []
  if (!items.length) return null
  return (
    <section className="section container container--narrow">
      <SectionHead title={s.title} />
      <div className="faq">
        {items.map((q, i) => (
          <details key={i} className="faq__item">
            <summary>{q.question}<IconChevronDown /></summary>
            <RichHtml value={q.answer} className="faq__answer" />
          </details>
        ))}
      </div>
    </section>
  )
}

function embedUrl(url?: string) {
  if (!url) return null
  const yt = url.match(/(?:youtube\.com\/(?:watch\?v=|shorts\/|embed\/)|youtu\.be\/)([\w-]{11})/)
  if (yt) return `https://www.youtube-nocookie.com/embed/${yt[1]}`
  const vimeo = url.match(/vimeo\.com\/(\d+)/)
  if (vimeo) return `https://player.vimeo.com/video/${vimeo[1]}`
  return null
}

function Video({ s }: { s: Json }) {
  const src = embedUrl(s.url)
  if (!src) return null
  return (
    <section className="section container">
      <SectionHead title={s.title} />
      <div className="video"><iframe src={src} title={s.title || 'Vídeo'} loading="lazy" allow="accelerometer; encrypted-media; picture-in-picture" allowFullScreen /></div>
    </section>
  )
}

function RichText({ s }: { s: Json }) {
  return (
    <section className={`section container container--narrow rich rich--${s.align || 'left'}`}>
      {s.title && <h2 className="section__title">{s.title}</h2>}
      <RichHtml value={s.text} className="prose" />
    </section>
  )
}
