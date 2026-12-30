import { Link } from 'react-router-dom'
import { useHead, useStore } from '../lib/store'

export function NotFound({ message }: { message?: string }) {
  const store = useStore()
  useHead({ title: `Página não encontrada | ${store.name}`, status: 404 })
  return (
    <div className="container empty empty--page">
      <h1 className="page-title">Ops! Não encontramos esta página.</h1>
      <p className="muted">{message ?? 'O endereço pode ter mudado ou o produto saiu de linha.'}</p>
      <Link to="/produtos" className="btn btn--primary">Ver produtos</Link>
    </div>
  )
}
