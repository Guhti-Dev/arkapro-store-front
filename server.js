// Servidor da loja pública: descobre a loja pelo endereço acessado (Host), busca os dados na
// API de vendas (chave X-Api-Key, só aqui no servidor), renderiza o React e repassa /api e /media.
// A sessão do comprador fica num cookie HttpOnly e vai para a API como X-Buyer-Token.
import fs from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import express from 'express'
import compression from 'compression'

const root = path.dirname(fileURLToPath(import.meta.url))
const isProd = process.env.NODE_ENV === 'production'
const port = Number(process.env.PORT || 5300)
const salesApi = (process.env.SALES_API_URL || 'http://localhost:5240').replace(/\/$/, '')
const apiKey = process.env.SALES_API_KEY || 'dev-chave-local-da-loja-publica-para-vendas-01'
// Arquivos de CSS gerados de cada loja (um por versão publicada). Se a pasta se perder, eles são
// recriados a partir da API na primeira visita: é só um cache em disco.
const cssDir = path.resolve(process.env.CSS_DIR || path.join(root, 'data/css'))
const secureCookies = process.env.COOKIE_SECURE ? process.env.COOKIE_SECURE === 'true' : isProd

// Endereços do painel que podem abrir a loja no editor visual (iframe + mensagens)
const editorOrigins = (process.env.PANEL_ORIGINS || 'http://localhost:5173 https://app.arkapro.com.br').split(/[\s,]+/).filter(Boolean)
const frameAncestors = `frame-ancestors 'self' ${editorOrigins.join(' ')}`

const BUYER_COOKIE = 'arka_buyer'
const PREVIEW_COOKIE = 'arka_preview'

function cookies(req) {
  const out = {}
  for (const part of (req.headers.cookie || '').split(';')) {
    const i = part.indexOf('=')
    if (i > 0) out[part.slice(0, i).trim()] = decodeURIComponent(part.slice(i + 1).trim())
  }
  return out
}

function setCookie(res, name, value, maxAgeSeconds, { crossSite = false } = {}) {
  // A prévia abre dentro do editor (iframe em outro endereço): precisa de SameSite=None (e Secure)
  const parts = [`${name}=${encodeURIComponent(value)}`, 'Path=/', 'HttpOnly', crossSite ? 'SameSite=None' : 'SameSite=Lax']
  if (maxAgeSeconds !== undefined) parts.push(`Max-Age=${maxAgeSeconds}`)
  if (secureCookies || crossSite) parts.push('Secure')
  res.append('Set-Cookie', parts.join('; '))
}

function storeHeaders(req, { published = false } = {}) {
  const c = cookies(req)
  const h = { 'X-Api-Key': apiKey, 'X-Store-Host': (req.headers['x-forwarded-host'] || req.headers.host || '').toString().split(',')[0].trim() }
  if (c[PREVIEW_COOKIE] && !published) h['X-Store-Preview'] = c[PREVIEW_COOKIE]
  if (c[BUYER_COOKIE]) h['X-Buyer-Token'] = c[BUYER_COOKIE]
  return h
}

/** Chamada à API de vendas a partir do servidor (SSR). */
async function callApi(req, apiPath, options) {
  const r = await fetch(`${salesApi}/api/store${apiPath}`, { headers: storeHeaders(req, options) })
  const text = await r.text()
  let body = null
  try { body = text ? JSON.parse(text) : null } catch { body = null }
  return { status: r.status, body }
}

const app = express()
app.disable('x-powered-by')
app.use(compression())

app.get('/health', (_req, res) => res.type('text').send('ok'))

// ── Imagens: repassa da API (cache longo, chaves imutáveis) ──
app.get('/media/*', async (req, res) => {
  try {
    const r = await fetch(`${salesApi}${req.path}`)
    if (!r.ok) return res.status(r.status).end()
    res.set('Content-Type', r.headers.get('content-type') || 'application/octet-stream')
    res.set('Cache-Control', 'public, max-age=31536000, immutable')
    res.send(Buffer.from(await r.arrayBuffer()))
  } catch {
    res.status(502).end()
  }
})

// ── API do navegador → API de vendas (com a chave e a sessão do comprador) ──
app.use('/api', express.json({ limit: '200kb' }), async (req, res) => {
  const target = `${salesApi}/api/store${req.url === '/' ? '' : req.url}`
  try {
    const init = { method: req.method, headers: { ...storeHeaders(req), 'Content-Type': 'application/json' } }
    if (!['GET', 'HEAD'].includes(req.method)) init.body = JSON.stringify(req.body ?? {})
    const r = await fetch(target, init)
    const text = await r.text()
    res.set('Cache-Control', 'no-store')

    // Login: o token vira cookie HttpOnly e não chega ao navegador
    if (req.path === '/account/verify' && r.ok) {
      const session = JSON.parse(text)
      const maxAge = Math.max(60, Math.floor((new Date(session.expiresAt).getTime() - Date.now()) / 1000))
      setCookie(res, BUYER_COOKIE, session.token, maxAge)
      return res.status(200).json({ buyer: session.buyer })
    }
    if (req.path === '/account/logout') setCookie(res, BUYER_COOKIE, '', 0)
    if (r.status === 401 && cookies(req)[BUYER_COOKIE] && req.path.startsWith('/account')) setCookie(res, BUYER_COOKIE, '', 0)

    res.status(r.status)
    if (r.headers.get('content-type')) res.set('Content-Type', r.headers.get('content-type'))
    res.send(text)
  } catch {
    res.status(502).json({ type: 'unavailable', title: 'Loja indisponível no momento. Tente de novo em instantes.', status: 502 })
  }
})

// ── Páginas (React no servidor) ──
let vite
let template
let render
let compileCss
if (!isProd) {
  const { createServer } = await import('vite')
  vite = await createServer({ root, server: { middlewareMode: true }, appType: 'custom' })
  app.use(vite.middlewares)
} else {
  template = await fs.readFile(path.join(root, 'dist/client/index.html'), 'utf-8')
  const server = await import('./dist/server/entry-server.js')
  render = server.render
  compileCss = server.compileStoreCss
  app.use('/assets', express.static(path.join(root, 'dist/client/assets'), { immutable: true, maxAge: '1y', index: false }))
  app.use(express.static(path.join(root, 'dist/client'), { index: false, maxAge: '1h' }))
}

// ── CSS da loja (versão publicada): lê do disco ou gera, salva e serve com cache longo ──
const writing = new Map()
app.get(/^\/_css\/v(\d{1,9})\.css$/, async (req, res) => {
  try {
    const r = await callApi(req, '', { published: true })
    const store = r.body
    if (r.status !== 200 || !/^[0-9a-f-]{36}$/i.test(store?.id ?? '')) return res.status(404).type('text/css').send('')
    const version = Number(store.configVersion) || 0
    const file = path.join(cssDir, store.id, `v${version}.css`)
    let css
    try {
      css = await fs.readFile(file, 'utf-8')
    } catch {
      const compile = compileCss ?? (await vite.ssrLoadModule('/src/entry-server.tsx')).compileStoreCss
      css = compile(store.config)
      // Grava uma vez só por arquivo (várias visitas ao mesmo tempo esperam a mesma gravação)
      if (!writing.has(file)) {
        writing.set(file, (async () => {
          await fs.mkdir(path.dirname(file), { recursive: true })
          const tmp = `${file}.${process.pid}.tmp`
          await fs.writeFile(tmp, css)
          await fs.rename(tmp, file)
        })().catch(e => console.error('Não foi possível salvar o CSS da loja', e)).finally(() => writing.delete(file)))
      }
      await writing.get(file)
    }
    // Pediu a versão atual: nunca muda (versão nova = nome novo). Outra versão: cache curto.
    const current = Number(req.params[0]) === version
    res.set('Cache-Control', current ? 'public, max-age=31536000, immutable' : 'public, max-age=60')
    res.type('text/css').send(css)
  } catch (e) {
    console.error(e)
    res.status(502).type('text/css').send('')
  }
})

app.get('*', async (req, res) => {
  try {
    // Link de pré-visualização: guarda num cookie de sessão e limpa a URL
    if (typeof req.query.preview === 'string' && req.query.preview) {
      setCookie(res, PREVIEW_COOKIE, req.query.preview, undefined, { crossSite: true })
      const url = new URL(req.originalUrl, 'http://x')
      url.searchParams.delete('preview')
      return res.redirect(302, url.pathname + url.search)
    }

    let html = template
    let renderFn = render
    if (!isProd) {
      html = await vite.transformIndexHtml(req.originalUrl, await fs.readFile(path.join(root, 'index.html'), 'utf-8'))
      renderFn = (await vite.ssrLoadModule('/src/entry-server.tsx')).render
    }

    const result = await renderFn(req.originalUrl, (apiPath) => callApi(req, apiPath))
    if (result.redirect) return res.redirect(302, result.redirect)
    const page = html
      .replace('<!--head-->', result.head)
      .replace('<!--app-->', result.html)
      .replace('<!--data-->', `<script>window.__ARKA__=${JSON.stringify(result.data && { ...result.data, editorOrigins: result.data.store?.preview ? editorOrigins : undefined }).replace(/</g, '\\u003c')}</script>`)
    res.status(result.status).set({ 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Content-Security-Policy': frameAncestors }).send(page)
  } catch (e) {
    vite?.ssrFixStacktrace(e)
    console.error(e)
    res.status(500).type('html').send('<!DOCTYPE html><meta charset="utf-8"><title>Erro</title><p style="font-family:sans-serif;padding:40px">Não foi possível abrir a loja agora. Tente de novo em instantes.</p>')
  }
})

app.listen(port, () => console.log(`Loja em http://*.localhost:${port} (API de vendas: ${salesApi})`))
