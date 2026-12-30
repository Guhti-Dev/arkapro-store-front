const brl = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })

export const money = (v: number) => brl.format(v)

export const discount = (price: number, compareAt?: number | null) =>
  compareAt && compareAt > price ? Math.round((1 - price / compareAt) * 100) : 0

export const date = (iso: string) => new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' })
export const dateTime = (iso: string) => new Date(iso).toLocaleString('pt-BR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })

export const digits = (s: string) => s.replace(/\D/g, '')

export const formatZip = (s: string) => digits(s).slice(0, 8).replace(/^(\d{5})(\d)/, '$1-$2')

export const formatPhone = (s: string) => {
  const d = digits(s).slice(0, 11)
  if (d.length <= 10) return d.replace(/^(\d{2})(\d)/, '($1) $2').replace(/(\d{4})(\d)/, '$1-$2')
  return d.replace(/^(\d{2})(\d)/, '($1) $2').replace(/(\d{5})(\d)/, '$1-$2')
}

export const formatDocument = (s: string) => {
  const d = digits(s).slice(0, 14)
  if (d.length <= 11) return d.replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d)/, '$1.$2').replace(/(\d{3})(\d{1,2})$/, '$1-$2')
  return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2')
}

export const days = (min?: number | null, max?: number | null) => {
  if (min == null && max == null) return ''
  if (!max || max === 0) return min === 0 || min == null ? 'Hoje' : `${min} dia${min === 1 ? '' : 's'} úteis`
  if (min === max) return `${max} dia${max === 1 ? '' : 's'} úteis`
  return `${min ?? 0} a ${max} dias úteis`
}
