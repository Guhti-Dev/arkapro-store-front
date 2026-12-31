// Gerador do CSS da loja: transforma as escolhas do visual (cores, fontes e o estilo de cada seção)
// em CSS. É o mesmo código no servidor (gera o arquivo /_css/v{n}.css da versão publicada) e no
// navegador (prévia ao vivo do editor). Tudo é conferido de novo aqui: só sai CSS de valores
// conhecidos (cores #rrggbb, números com limite, opções da lista), nunca texto livre.
import type { Block, Json, StoreConfig } from './types'

const MOBILE = '(max-width:760px)'
const DESKTOP = '(min-width:761px)'
const TABLET = '(min-width:761px) and (max-width:1024px)'
const WIDE = '(min-width:1025px)'

const isHex = (v: unknown): v is string => typeof v === 'string' && /^#[0-9a-fA-F]{6}$/.test(v)
const isFont = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9 ]{2,40}$/.test(v)
const isId = (v: unknown): v is string => typeof v === 'string' && /^[A-Za-z0-9_-]{1,40}$/.test(v)
const int = (v: unknown, min: number, max: number): number | undefined => {
  const n = typeof v === 'number' ? v : typeof v === 'string' && v.trim() ? Number(v) : NaN
  return Number.isFinite(n) ? Math.min(max, Math.max(min, Math.round(n))) : undefined
}
const pick = <T extends string>(v: unknown, options: readonly T[]): T | undefined => options.includes(v as T) ? v as T : undefined

const SIZES = ['s', 'm', 'l', 'xl'] as const
type Size = typeof SIZES[number]

const fontStack = (f: string) => `'${f}', system-ui, -apple-system, 'Segoe UI', sans-serif`

// ── Aparência geral (variáveis da loja) ─────────────────────────────────────

/** Variáveis de cor e fonte da loja (valem também para checkout, conta e pedido). */
export function themeCss(a: Json) {
  const radius = a.radius === 'square' ? '0px' : a.radius === 'round' ? '18px' : '8px'
  const color = (v: unknown, fallback: string) => isHex(v) ? v : fallback
  const font = (v: unknown, fallback: string) => fontStack(isFont(v) ? v : fallback)
  return `:root{--primary:${color(a.primaryColor, '#111111')};--accent:${color(a.accentColor, '#e4572e')};--bg:${color(a.backgroundColor, '#ffffff')};` +
    `--surface:${color(a.surfaceColor, '#f5f5f4')};--text:${color(a.textColor, '#1c1917')};--radius:${radius};` +
    `--font-heading:${font(a.headingFont, 'Poppins')};--font-body:${font(a.bodyFont, 'Inter')};` +
    `--heading-transform:${a.headingCase === 'upper' ? 'uppercase' : 'none'};}`
}

function allBlocks(config: StoreConfig): Block[] {
  return [...(config.home ?? []), ...(config.pages ?? []).flatMap(p => p.blocks ?? [])]
}

/** Endereço do Google Fonts com as fontes da loja e as escolhidas nas seções. */
export function fontsHref(config: StoreConfig) {
  const a = config.appearance ?? {}
  const fonts = new Set<string>([isFont(a.headingFont) ? a.headingFont : 'Poppins', isFont(a.bodyFont) ? a.bodyFont : 'Inter'])
  for (const b of allBlocks(config)) {
    const d = b.style?.desktop ?? {}
    if (isFont(d.headingFont)) fonts.add(d.headingFont)
    if (isFont(d.bodyFont)) fonts.add(d.bodyFont)
  }
  return `https://fonts.googleapis.com/css2?${[...fonts].map(f => `family=${encodeURIComponent(f)}:wght@400;500;600;700;800`).join('&')}&display=swap`
}

// ── Estilo por seção ────────────────────────────────────────────────────────

const SPACE_DESKTOP = [0, 16, 32, 56, 88, 128]
const SPACE_MOBILE = [0, 12, 24, 40, 60, 84]
const WIDTH: Record<string, string> = { narrow: '760px', normal: '1320px', wide: '1560px', full: 'none' }
const TITLE_DESKTOP: Record<Size, number> = { s: 22, m: 30, l: 40, xl: 52 }
const TITLE_MOBILE: Record<Size, number> = { s: 20, m: 24, l: 28, xl: 32 }
const HERO_DESKTOP: Record<Size, number> = { s: 36, m: 48, l: 60, xl: 72 }
const HERO_MOBILE: Record<Size, number> = { s: 26, m: 30, l: 36, xl: 40 }
const TEXT_DESKTOP: Record<Size, number> = { s: 14, m: 16, l: 18, xl: 20 }
const TEXT_MOBILE: Record<Size, number> = { s: 14, m: 15, l: 16, xl: 18 }

const TEXT_SELECTORS = ['.prose', '.hero__subtitle', '.banner p', '.testimonial blockquote', '.faq__answer', '.faq summary', '.benefit']
const TITLE_SELECTORS = ['.section__title', '.banner h2']
const HEADING_SELECTORS = ['.section__title', '.hero__title', '.banner h2', 'h1', 'h2', 'h3']

/** Regras CSS agrupadas por media query. */
class Sheet {
  private groups = new Map<string, string[]>()
  add(media: string, selector: string, decls: string) {
    if (!decls) return
    const list = this.groups.get(media) ?? []
    list.push(`${selector}{${decls}}`)
    this.groups.set(media, list)
  }
  toString() {
    const order = ['', DESKTOP, WIDE, TABLET, MOBILE]
    return order.filter(m => this.groups.has(m)).map(m => {
      const body = this.groups.get(m)!.join('')
      return m ? `@media ${m}{${body}}` : body
    }).join('\n')
  }
}

function blockCss(sheet: Sheet, block: Block) {
  if (!isId(block.id) || !block.style) return
  const S = `[data-s="${block.id}"]`
  const sel = (parts: string[]) => parts.map(p => `${S} ${p}`).join(',')
  const d: Json = block.style.desktop ?? {}
  const m: Json = block.style.mobile ?? {}
  const type = block.type

  // Largura, cores e fontes: iguais em todas as telas
  const width = pick(d.width, ['narrow', 'normal', 'wide', 'full'] as const)
  if (width && width !== 'normal') sheet.add('', `${S} .container`, `max-width:${WIDTH[width]}`)
  if (isHex(d.background)) {
    sheet.add('', S, `background:${d.background}`)
    sheet.add('', `${S}>.section--surface`, 'background:transparent')
  }
  if (isHex(d.textColor)) {
    sheet.add('', S, `color:${d.textColor}`)
    sheet.add('', sel([...HEADING_SELECTORS, '.prose', '.muted']), 'color:inherit')
  }
  if (isFont(d.headingFont)) sheet.add('', sel(HEADING_SELECTORS), `font-family:${fontStack(d.headingFont)}`)
  if (isFont(d.bodyFont)) sheet.add('', S, `font-family:${fontStack(d.bodyFont)}`)

  // Espaços: no celular, o valor dele ou o mesmo degrau numa escala menor
  const spacing = (key: 'spaceTop' | 'spaceBottom') => {
    const dv = int(d[key], 0, 5)
    const mv = int(m[key], 0, 5) ?? dv
    const prop = key === 'spaceTop' ? 'top' : 'bottom'
    const apply = (media: string, px: number) => {
      sheet.add(media, `${S}>section:not(.section--surface)`, `padding-${prop}:${px}px`)
      sheet.add(media, `${S}>.section--surface`, `margin-${prop}:${px}px`)
    }
    if (dv !== undefined) apply(DESKTOP, SPACE_DESKTOP[dv])
    if (mv !== undefined) apply(MOBILE, SPACE_MOBILE[mv])
  }
  spacing('spaceTop')
  spacing('spaceBottom')
  // Com cor de fundo, a seção precisa de respiro embaixo (as seções só têm espaço em cima)
  if (isHex(d.background) && d.spaceBottom === undefined) {
    sheet.add(DESKTOP, `${S}>section:not(.section--surface)`, 'padding-bottom:56px')
    sheet.add(MOBILE, `${S}>section:not(.section--surface)`, 'padding-bottom:40px')
  }

  // Altura (banners e imagem do texto). No celular há teto e piso para o texto não cortar.
  const dh = int(d.height, 200, 800)
  const mh = int(m.height, 160, 640)
  const heightRule = (h: number) =>
    type === 'hero' ? [`.hero`, `height:${h}px`] : type === 'banner' ? [`.banner`, `min-height:${h}px`] : [`.text-image__img`, `aspect-ratio:auto;height:${h}px`]
  if (dh !== undefined) { const [s, v] = heightRule(dh); sheet.add(DESKTOP, `${S} ${s}`, v) }
  const mobileHeight = mh ?? (dh !== undefined ? Math.min(dh, type === 'hero' ? 560 : type === 'banner' ? 480 : 420) : undefined)
  if (mobileHeight !== undefined) {
    const h = type === 'hero' ? Math.max(320, mobileHeight) : mobileHeight
    const [s, v] = heightRule(h)
    sheet.add(MOBILE, `${S} ${s}`, type === 'hero' ? `${v};max-height:none` : v)
  }

  // Tamanho do título e do texto
  const dTitle = pick(d.titleSize, SIZES)
  const mTitle = pick(m.titleSize, SIZES) ?? dTitle
  const titleSel = type === 'hero' ? `${S} .hero__title` : sel(TITLE_SELECTORS)
  if (dTitle) sheet.add(DESKTOP, titleSel, `font-size:${(type === 'hero' ? HERO_DESKTOP : TITLE_DESKTOP)[dTitle]}px`)
  if (mTitle) sheet.add(MOBILE, titleSel, `font-size:${(type === 'hero' ? HERO_MOBILE : TITLE_MOBILE)[mTitle]}px`)
  const dText = pick(d.textSize, SIZES)
  const mText = pick(m.textSize, SIZES) ?? dText
  if (dText) sheet.add(DESKTOP, sel(TEXT_SELECTORS), `font-size:${TEXT_DESKTOP[dText]}px`)
  if (mText) sheet.add(MOBILE, sel(TEXT_SELECTORS), `font-size:${TEXT_MOBILE[mText]}px`)

  // Alinhamento
  const alignRules = (media: string, align: 'left' | 'center') => {
    const c = align === 'center'
    sheet.add(media, `${S} .section__head`, c ? 'flex-direction:column;align-items:center;text-align:center' : 'flex-direction:row;align-items:flex-end;text-align:left')
    sheet.add(media, sel(['.text-image__text', '.banner__content']), c ? 'align-items:center;text-align:center' : 'align-items:flex-start;text-align:left')
    sheet.add(media, sel(['.testimonial', '.faq summary', '.rich']), `text-align:${align}`)
  }
  const dAlign = pick(d.align, ['left', 'center'] as const)
  const mAlign = pick(m.align, ['left', 'center'] as const)
  if (dAlign) alignRules('', dAlign)
  if (mAlign && mAlign !== dAlign) alignRules(MOBILE, mAlign)

  // Colunas: no computador o escolhido, no tablet no máximo 3, no celular só se ele escolher
  const columns = (media: string, n: number) => {
    if (type === 'products') {
      sheet.add(media, `${S} .grid:not(.grid--carousel)`, `grid-template-columns:repeat(${n},minmax(0,1fr))`)
      sheet.add(media, `${S} .grid--carousel`, media === MOBILE
        ? `grid-auto-columns:${n === 1 ? '86%' : n === 2 ? '46%' : '31%'}`
        : `grid-auto-columns:calc((100% - ${(n - 1) * 20}px)/${n})`)
    } else if (type === 'categories') {
      sheet.add(media, `${S} .cats`, `grid-template-columns:repeat(${n},minmax(0,1fr))`)
    } else if (type === 'testimonials') {
      sheet.add(media, `${S} .testimonials`, `grid-template-columns:repeat(${n},minmax(0,1fr))`)
    }
  }
  const dCols = int(d.columns, 2, 6)
  const mCols = int(m.columns, 1, 3)
  if (dCols !== undefined) { columns(WIDE, dCols); columns(TABLET, Math.min(dCols, 3)) }
  if (mCols !== undefined) columns(MOBILE, mCols)
}

/** CSS completo da loja: variáveis + estilo de cada seção (início e páginas). */
export function compileStoreCss(config: StoreConfig) {
  const sheet = new Sheet()
  for (const b of allBlocks(config)) blockCss(sheet, b)
  return `${themeCss(config.appearance ?? {})}\n${sheet}`.replace(/</g, '')
}
