import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom/server'
import { App, Closed } from './App'
import { DataProvider, type ApiResult, type Cache } from './lib/data'
import { blockPaths, paths } from './lib/paths'
import { HeadProvider, mediaUrl, type HeadData } from './lib/store'
import { compileStoreCss, fontsHref } from './lib/styleCompiler'
import type { Store } from './lib/types'

const esc = (s: string) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')

/** Caminhos da API que a página precisa para sair pronta do servidor. */
function needs(pathname: string, search: URLSearchParams, store: Store): string[] {
  let m: RegExpMatchArray | null
  if (pathname === '/') return blockPaths(store.config.home, store)
  if (pathname === '/produtos') return [paths.listing(search)]
  if ((m = pathname.match(/^\/categoria\/([^/]+)$/))) return store.categories.some(c => c.slug === decodeURIComponent(m![1])) ? [paths.listing(search, decodeURIComponent(m[1]))] : []
  if ((m = pathname.match(/^\/produto\/([^/]+)$/))) return [paths.product(decodeURIComponent(m[1]))]
  if ((m = pathname.match(/^\/pedido\/([0-9a-f-]{36})$/i))) return [paths.order(m[1], search.get('t'))]
  if ((m = pathname.match(/^\/pagina\/([^/]+)$/))) return blockPaths(store.config.pages?.find(p => p.slug === decodeURIComponent(m![1]))?.blocks, store)
  return []
}

export async function render(url: string, callApi: (path: string) => Promise<ApiResult>) {
  const storeResult = await callApi(paths.store)
  if (storeResult.status !== 200) {
    const name = storeResult.body?.type === 'store_closed' ? storeResult.body.storeName as string : undefined
    return {
      status: storeResult.status === 404 ? 404 : 503,
      head: `<title>${esc(name ?? 'Loja não encontrada')}</title><meta name="robots" content="noindex">`,
      html: renderToString(<Closed storeName={name} />),
      data: null,
    }
  }
  const store = storeResult.body as Store
  const { pathname, searchParams } = new URL(url, 'http://loja')
  const cache: Cache = { [paths.store]: storeResult }
  await Promise.all(needs(pathname, searchParams, store).map(async p => { cache[p] = await callApi(p) }))

  const head: HeadData = {}
  const html = renderToString(
    <HeadProvider value={head}>
      <DataProvider cache={cache}>
        <StaticRouter location={url}><App store={store} /></StaticRouter>
      </DataProvider>
    </HeadProvider>,
  )

  const a = store.config.appearance ?? {}
  const title = head.title || store.config.seo?.title || store.name
  const description = head.description || store.config.seo?.description || ''
  const favicon = mediaUrl(store, a.favicon, 'thumb')
  const image = head.image || mediaUrl(store, store.config.seo?.image, 'large')
  const tags = [
    `<title>${esc(title)}</title>`,
    description && `<meta name="description" content="${esc(description)}">`,
    `<meta property="og:title" content="${esc(title)}">`,
    description && `<meta property="og:description" content="${esc(description)}">`,
    image && `<meta property="og:image" content="${esc(image)}">`,
    `<meta name="theme-color" content="${esc(a.primaryColor || '#111111')}">`,
    favicon ? `<link rel="icon" href="${esc(favicon)}">` : '',
    store.preview || /^\/(checkout|conta|pedido|carrinho)/.test(pathname) ? '<meta name="robots" content="noindex">' : '',
    '<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>',
    `<link rel="stylesheet" href="${esc(fontsHref(store.config))}">`,
    // Publicada: arquivo de CSS da versão (cache longo). Prévia: CSS do rascunho no próprio HTML.
    store.preview || !(store.configVersion > 0)
      ? `<style id="store-css">${compileStoreCss(store.config)}</style>`
      : `<link rel="stylesheet" id="store-css" href="/_css/v${store.configVersion}.css">`,
  ].filter(Boolean).join('\n    ')

  return { status: head.status ?? 200, head: tags, html, data: { store, cache } }
}

/** Usado pelo servidor para gerar o arquivo /_css/v{n}.css. */
export { compileStoreCss }
