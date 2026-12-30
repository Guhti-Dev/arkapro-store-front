import { Blocks } from '../components/Blocks'
import { useHead, useStore } from '../lib/store'

export function Home() {
  const store = useStore()
  const seo = store.config.seo ?? {}
  useHead({ title: seo.title || store.name, description: seo.description })
  return <Blocks blocks={store.config.home} />
}
