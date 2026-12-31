export type Json = Record<string, any>

export interface Category { id: string; name: string; slug: string; description?: string | null }

/** style: estilo da seção no editor visual (computador e celular); vira CSS em styleCompiler. */
export interface Block { id: string; type: string; hidden?: boolean; settings: Json; style?: { desktop?: Json; mobile?: Json } }

export interface StoreConfig {
  appearance: Json
  menu?: { label: string; type: string; target?: string }[]
  footer?: Json
  seo?: Json
  home?: Block[]
  pages?: { slug: string; title: string; blocks: Block[] }[]
}

export interface Store {
  id: string; slug: string; name: string; themeKey: string; config: StoreConfig
  whatsApp?: string | null; contactEmail?: string | null; contactPhone?: string | null; address?: string | null
  categories: Category[]; preview: boolean; paymentMethods: string[]; mediaBaseUrl: string
  /** Versão publicada do visual (nome do arquivo de CSS: /_css/v{n}.css). */
  configVersion: number
}

export interface ProductCard {
  id: string; name: string; slug: string; price: number; compareAtPrice?: number | null
  imageUrl?: string | null; hoverImageUrl?: string | null; hasVariants: boolean; categorySlug?: string | null
}

export interface Paged<T> { items: T[]; total: number; page: number; pageSize: number }

export interface Variant { id: string; name: string; price: number; compareAtPrice?: number | null; available: boolean }
export interface Image { url: string; thumbUrl: string; largeUrl: string; alt: string; width: number; height: number }

export interface Product {
  id: string; name: string; slug: string; description?: string | null; price: number; compareAtPrice?: number | null
  kind: string; categoryName?: string | null; categorySlug?: string | null; optionName?: string | null
  variants: Variant[]; images: Image[]; related: ProductCard[]
}

export interface CartLine { productId: string; variantId?: string | null; quantity: number }

export interface CheckoutResult { orderId: string; number: number; accessToken: string; checkoutUrl?: string | null; total: number; status: string }

export interface QuoteLine {
  productId: string; variantId?: string | null; name: string; variantName?: string | null; slug: string
  imageUrl?: string | null; unitPrice: number; quantity: number; total: number; problem?: string | null
}

export interface ShippingQuote {
  methodId: string; kind: string; name: string; price: number; minDays?: number | null; maxDays?: number | null
  instructions?: string | null; needsAddress: boolean
}

export interface CartQuote { lines: QuoteLine[]; subtotal: number; needsShipping: boolean; shipping: ShippingQuote[] }

export interface Address { zip: string; street: string; number: string; complement?: string; district: string; city: string; state: string }

export interface OrderItem { name: string; variantName?: string | null; imageUrl?: string | null; unitPrice: number; quantity: number; total: number }
export interface OrderEvent { status: string; note?: string | null; createdAt: string }

export interface Order {
  id: string; number: number; status: string; statusLabel: string; customerName: string; shippingName?: string | null
  address?: Address | null; subtotal: number; shippingPrice: number; discount: number; total: number; paymentMethod?: string | null
  checkoutUrl?: string | null; trackingCode?: string | null; trackingUrl?: string | null; items: OrderItem[]; events: OrderEvent[]; createdAt: string
}

export interface Buyer { id: string; email: string; name?: string | null; phone?: string | null; document?: string | null; lastAddress?: Address | null }

export interface ApiError { type?: string; title?: string; status?: number; errors?: Record<string, string[]>; storeName?: string }

export const STATUS_LABEL: Record<string, string> = {
  AwaitingPayment: 'Aguardando pagamento', Paid: 'Pago', Preparing: 'Em separação', Shipped: 'Enviado', Delivered: 'Entregue', Canceled: 'Cancelado',
}
