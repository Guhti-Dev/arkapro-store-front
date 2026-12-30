import { hydrateRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { App } from './App'
import { DataProvider, type Cache } from './lib/data'
import type { Store } from './lib/types'

declare global { interface Window { __ARKA__: { store: Store; cache: Cache } | null } }

const data = window.__ARKA__
if (data) {
  hydrateRoot(document.getElementById('root')!,
    <DataProvider cache={data.cache}>
      <BrowserRouter><App store={data.store} /></BrowserRouter>
    </DataProvider>)
}
