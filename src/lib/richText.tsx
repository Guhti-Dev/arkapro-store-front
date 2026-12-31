// ─── Texto formatado (descrições e textos das seções) ─────────────────────────
// O painel salva o HTML restrito do editor (o mesmo do orçamento). Aqui ele é
// reescrito do zero com uma lista fechada de marcações, no servidor (SSR) e no
// navegador, sem depender do DOM: o que não está na lista vira texto ou some.
//   <p> <br> <strong> <em> <u> <s> <ul> <ol> <li>
//   <a href>   http(s), mailto, tel ou caminho da loja (/produtos…)
//   <span style="color: …">
// Texto puro antigo continua valendo: cada linha vira um parágrafo.

import { useMemo } from 'react'

const RICH_TAG = /<\/?(p|br|strong|b|em|i|u|s|strike|del|ul|ol|li|a|span)\b[^>]*>/i
const ALIAS: Record<string, string> = { b: 'strong', i: 'em', strike: 's', del: 's' }
const KEEP = new Set(['p', 'br', 'strong', 'em', 'u', 's', 'ul', 'ol', 'li', 'a', 'span'])
/** Descartadas com o conteúdo. */
const DROP = new Set(['script', 'style', 'template', 'noscript', 'iframe', 'object', 'embed', 'title', 'head', 'svg', 'math', 'textarea', 'select'])
const TOKEN = /<!--[\s\S]*?-->|<(\/?)([a-zA-Z][a-zA-Z0-9]*)((?:[^>"']|"[^"]*"|'[^']*')*)>|<|[^<]+/g

const escapeHtml = (t: string) => t.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

function decodeEntities(t: string): string {
  return t.replace(/&(#x[0-9a-f]+|#\d+|amp|lt|gt|quot|apos|nbsp);/gi, (_, e: string) => {
    const k = e.toLowerCase()
    if (k === 'amp') return '&'
    if (k === 'lt') return '<'
    if (k === 'gt') return '>'
    if (k === 'quot') return '"'
    if (k === 'apos') return "'"
    if (k === 'nbsp') return '\u00a0'
    const code = k.startsWith('#x') ? parseInt(k.slice(2), 16) : parseInt(k.slice(1), 10)
    return Number.isFinite(code) && code > 0 && code < 0x110000 ? String.fromCodePoint(code) : ''
  })
}

function attr(attrs: string, name: string): string | null {
  const m = new RegExp(`(?:^|\\s)${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)'|([^\\s"'>]+))`, 'i').exec(attrs)
  return m ? decodeEntities(m[1] ?? m[2] ?? m[3] ?? '') : null
}

/** Link aceito: http(s), mailto, tel ou caminho da própria loja. Sem protocolo, https. */
function safeHref(raw: string | null): { href: string; external: boolean } | null {
  const href = raw?.trim()
  if (!href) return null
  if (href.startsWith('/') && !href.startsWith('//')) return { href, external: false }
  if (/^(https?:|mailto:|tel:)/i.test(href)) return { href, external: true }
  if (/^[a-z][a-z0-9+.-]*:/i.test(href) || href.startsWith('//') || href.startsWith('#')) return null
  return { href: `https://${href}`, external: true }
}

function safeColor(style: string | null): string | null {
  const m = /(?:^|;)\s*color\s*:\s*([^;]+)/i.exec(style ?? '')
  const v = m?.[1].trim().toLowerCase()
  if (!v) return null
  let x = /^#([0-9a-f]{3})$/.exec(v)
  if (x) return '#' + x[1].split('').map(h => h + h).join('')
  if (/^#[0-9a-f]{6}$/.test(v)) return v
  const rgb = /^rgba?\(\s*(\d{1,3})\s*,\s*(\d{1,3})\s*,\s*(\d{1,3})\s*(?:,\s*[\d.]+\s*)?\)$/.exec(v)
  if (rgb) {
    const n = [rgb[1], rgb[2], rgb[3]].map(Number)
    if (n.every(c => c <= 255)) return '#' + n.map(c => c.toString(16).padStart(2, '0')).join('')
  }
  return null
}

export function isRichText(value: string | null | undefined): boolean {
  return !!value && RICH_TAG.test(value)
}

function plainToHtml(text: string): string {
  return text.split(/\r?\n/).map(l => l.trim()).filter(Boolean).map(l => `<p>${escapeHtml(l)}</p>`).join('')
}

/** HTML seguro para pôr na página (vazio quando não há texto). */
export function toSafeHtml(value: string | null | undefined): string {
  if (!value || !value.trim()) return ''
  if (!isRichText(value)) return plainToHtml(value)

  const out: string[] = []
  const open: string[] = []          // marcação aberta (para fechar na ordem certa)
  const closers: string[] = []       // como fechar cada uma (link inválido vira <span>)
  let dropping: string | null = null
  let dropDepth = 0

  for (const m of value.matchAll(TOKEN)) {
    const [token, closing, rawName, attrs = ''] = m
    if (token.startsWith('<!--')) continue
    if (!rawName) {
      if (!dropping) out.push(escapeHtml(decodeEntities(token)))
      continue
    }
    const name = rawName.toLowerCase()

    if (dropping) {
      if (name === dropping) dropDepth += closing ? -1 : 1
      if (dropDepth <= 0) dropping = null
      continue
    }
    if (DROP.has(name)) {
      if (!closing && !/\/\s*$/.test(attrs)) { dropping = name; dropDepth = 1 }
      continue
    }

    const tag = ALIAS[name] ?? name
    if (!KEEP.has(tag)) continue                                // desembrulha o desconhecido
    if (tag === 'br') { if (!closing) out.push('<br>'); continue }

    if (closing) {
      const at = open.lastIndexOf(tag)
      if (at < 0) continue
      while (open.length > at) { open.pop(); out.push(closers.pop()!) }
      continue
    }

    if (tag === 'a') {
      const link = safeHref(attr(attrs, 'href'))
      if (!link) { open.push('a'); closers.push('</span>'); out.push('<span>'); continue } // mantém o texto, sem link
      out.push(link.external
        ? `<a href="${escapeHtml(link.href)}" target="_blank" rel="noopener noreferrer nofollow">`
        : `<a href="${escapeHtml(link.href)}">`)
    } else if (tag === 'span') {
      const color = safeColor(attr(attrs, 'style'))
      out.push(color ? `<span style="color: ${color}">` : '<span>')
    } else {
      out.push(`<${tag}>`)
    }
    open.push(tag)
    closers.push(`</${tag}>`)
  }
  while (closers.length) out.push(closers.pop()!)

  const html = out.join('')
  return html.replace(/<p><\/p>/g, '').trim() ? html : ''
}

/** Só o texto (títulos, descrição do Google, resumos). */
export function richTextToPlain(value: string | null | undefined): string {
  if (!value) return ''
  if (!isRichText(value)) return value.replace(/\s+/g, ' ').trim()
  return decodeEntities(value
    .replace(/<(script|style)\b[\s\S]*?<\/\1\s*>/gi, ' ')
    .replace(/<\/(p|li)>|<br\s*\/?>/gi, ' ')
    .replace(/<[^>]*>/g, ''))
    .replace(/\s+/g, ' ').trim()
}

/** Texto formatado do painel, já limpo. */
export function RichHtml({ value, className }: { value: string | null | undefined; className?: string }) {
  const html = useMemo(() => toSafeHtml(value), [value])
  if (!html) return null
  return <div className={`rich-text${className ? ` ${className}` : ''}`} dangerouslySetInnerHTML={{ __html: html }} />
}
