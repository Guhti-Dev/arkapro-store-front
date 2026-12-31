import { useState } from 'react'
import { hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { App } from './App'
import { EditorBridge, editorAllowed } from './editor/bridge'
import { DataProvider, type Cache } from './lib/data'
import type { Store } from './lib/types'

declare global { interface Window { __ARKA__: { store: Store; cache: Cache; editorOrigins?: string[] } | null } }

/** Guarda a loja num estado: no editor visual, o rascunho chega do painel e troca a configuração. */
function Root({ initial, editorOrigins }: { initial: Store; editorOrigins?: string[] }) {
  const [store, setStore] = useState(initial)
  return (
    <>
      {editorAllowed(initial, editorOrigins) && <EditorBridge origins={editorOrigins!} setStore={setStore} />}
      <App store={store} />
    </>
  )
}

const data = window.__ARKA__
if (data) {
  hydrateRoot(document.getElementById('root')!,
    <DataProvider cache={data.cache}>
      <BrowserRouter><Root initial={data.store} editorOrigins={data.editorOrigins} /></BrowserRouter>
    </DataProvider>)
}
