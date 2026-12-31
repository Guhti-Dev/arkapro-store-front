// Modo editor: a loja aberta dentro do editor visual do painel (iframe). Recebe o rascunho por
// postMessage e redesenha na hora, sem salvar; avisa o painel quando o vendedor clica numa seção.
// Só liga dentro de um iframe, na pré-visualização (cookie de prévia) e para mensagens vindas
// dos endereços do painel (lista que o servidor manda em editorOrigins).
import { useEffect, useRef } from 'react'
import { useLocation, useNavigate } from 'react-router-dom'
import { compileStoreCss, fontsHref } from '../lib/styleCompiler'
import type { Store, StoreConfig } from '../lib/types'

type FromPanel =
  | { source: 'arka-editor'; type: 'draft'; config: StoreConfig }
  | { source: 'arka-editor'; type: 'navigate'; path: string }
  | { source: 'arka-editor'; type: 'select'; id: string | null; scroll?: boolean }

export function editorAllowed(store: Store, origins: string[] | undefined) {
  return typeof window !== 'undefined' && window.parent !== window && store.preview && (origins?.length ?? 0) > 0
}

/** Troca o CSS e as fontes da página pelos do rascunho. */
function applyCss(config: StoreConfig) {
  let el = document.getElementById('store-css')
  if (!el || el.tagName !== 'STYLE') {
    const style = document.createElement('style')
    style.id = 'store-css'
    if (el) el.replaceWith(style); else document.head.appendChild(style)
    el = style
  }
  el.textContent = compileStoreCss(config)
  const fonts = document.querySelector<HTMLLinkElement>('link[href^="https://fonts.googleapis.com/css2"]')
  const href = fontsHref(config)
  if (fonts && fonts.href !== href) fonts.href = href
}

function mark(id: string | null, cls: string) {
  document.querySelectorAll(`.${cls}`).forEach(e => e.classList.remove(cls))
  if (id && /^[A-Za-z0-9_-]{1,40}$/.test(id)) document.querySelector(`[data-s="${id}"]`)?.classList.add(cls)
}

export function EditorBridge({ origins, setStore }: { origins: string[]; setStore: (fn: (s: Store) => Store) => void }) {
  const navigate = useNavigate()
  const location = useLocation()
  const panel = useRef<string | null>(null)
  const selected = useRef<string | null>(null)

  const post = (msg: object) => {
    if (panel.current) window.parent.postMessage({ source: 'arka-store', ...msg }, panel.current)
    else origins.forEach(o => window.parent.postMessage({ source: 'arka-store', ...msg }, o))
  }

  useEffect(() => {
    document.documentElement.classList.add('editor-mode')

    const onMessage = (e: MessageEvent) => {
      if (!origins.includes(e.origin) || e.source !== window.parent) return
      const msg = e.data as FromPanel
      if (msg?.source !== 'arka-editor') return
      panel.current = e.origin
      if (msg.type === 'draft' && msg.config && typeof msg.config === 'object') {
        setStore(s => ({ ...s, config: msg.config }))
        applyCss(msg.config)
        // A seção selecionada pode ter sido redesenhada: marca de novo
        requestAnimationFrame(() => mark(selected.current, 'editor-selected'))
      } else if (msg.type === 'navigate' && typeof msg.path === 'string' && msg.path.startsWith('/')) {
        navigate(msg.path)
      } else if (msg.type === 'select') {
        selected.current = msg.id
        mark(msg.id, 'editor-selected')
        if (msg.scroll && msg.id) document.querySelector(`[data-s="${msg.id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' })
      }
    }

    // Clique: seleciona a seção e não segue links (navegar é pelo painel)
    const onClick = (e: MouseEvent) => {
      const target = e.target as Element
      const section = target.closest('[data-s]')
      if (target.closest('a, button, form, summary')) e.preventDefault()
      if (section) {
        e.stopPropagation()
        const id = section.getAttribute('data-s')
        selected.current = id
        mark(id, 'editor-selected')
        post({ type: 'select', id })
      }
    }
    const onSubmit = (e: Event) => e.preventDefault()

    window.addEventListener('message', onMessage)
    document.addEventListener('click', onClick, true)
    document.addEventListener('submit', onSubmit, true)
    post({ type: 'ready', path: window.location.pathname })
    return () => {
      window.removeEventListener('message', onMessage)
      document.removeEventListener('click', onClick, true)
      document.removeEventListener('submit', onSubmit, true)
    }
  }, [])

  useEffect(() => { post({ type: 'location', path: location.pathname }) }, [location.pathname])
  return null
}
