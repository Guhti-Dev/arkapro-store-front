import { useParams } from 'react-router-dom'
import { Blocks } from '../components/Blocks'
import { useHead, useStore } from '../lib/store'
import { NotFound } from './NotFound'

export function CustomPage() {
  const { slug } = useParams()
  const store = useStore()
  const page = store.config.pages?.find(p => p.slug === slug)
  useHead({ title: page ? `${page.title} | ${store.name}` : undefined })
  if (!page) return <NotFound />
  return <Blocks blocks={page.blocks} />
}
