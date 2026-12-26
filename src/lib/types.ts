export type Section = 'handbags' | 'jewellery' | 'accessories'

export type Category = { id: number; slug: string; name: string; description: string; section: Section; position: number; productCount: number }

export type Variant = { id: string; name: string; swatch: string | null; image: string | null; stock: number }

export type Product = {
  id: string
  slug: string
  name: string
  description: string
  material: string
  dimensions: string
  category: { slug: string; name: string; section: Section }
  price: number
  compareAt: number | null
  featured: boolean
  active: boolean
  images: string[]
  variants: Variant[]
  stock: number
  createdAt: string
}

export type CartItem = {
  variantId: string
  productId: string
  slug: string
  name: string
  variantName: string
  image: string
  price: number
  compareAt: number | null
  quantity: number
  stock: number
}

export type Cart = {
  items: CartItem[]
  count: number
  subtotal: number
  savings: number
  discount: { code: string; percent: number; amount: number } | null
  total: number
}

export type User = {
  id: string
  name: string
  email: string
  role: 'customer' | 'admin'
  phone: string
  address: string
  city: string
  postcode: string
  country: string
}

export type OrderStatus = 'awaiting_payment' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled'
export type PaymentMethod = 'card' | 'cash_on_delivery'

export type Order = {
  id: string
  userId: string
  email: string
  name: string
  phone: string
  address: string
  city: string
  postcode: string
  country: string
  subtotal: number
  discount: number
  discountCode: string | null
  total: number
  paymentMethod: PaymentMethod
  status: OrderStatus
  card: { brand: string; last4: string } | null
  paidAt: string | null
  refundedAt: string | null
  createdAt: string
  items: { productId: string | null; name: string; variantName: string; image: string; price: number; quantity: number }[]
  events: { status: OrderStatus; at: string }[]
}

export const STATUS_LABELS: Record<OrderStatus, string> = {
  awaiting_payment: 'Awaiting payment',
  confirmed: 'Confirmed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled'
}

/** Which statuses an admin can move an order to. */
export const NEXT_STATUSES: Record<OrderStatus, OrderStatus[]> = {
  awaiting_payment: ['cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: []
}
