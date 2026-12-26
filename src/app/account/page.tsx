import type { Metadata } from 'next'
import Link from 'next/link'
import { redirect } from 'next/navigation'
import ProductCard from '@/components/product/ProductCard'
import OrderBadge from '@/components/store/OrderBadge'
import ProfileForm from '@/components/store/ProfileForm'
import SignOut from '@/components/store/SignOut'
import { currentUser } from '@/lib/auth'
import { formatDate, money, shortOrderId } from '@/lib/config'
import { db } from '@/lib/db'
import { listOrders } from '@/lib/orders'
import { listProducts } from '@/lib/products'

export const metadata: Metadata = { title: 'Account' }
const TABS = [['orders', 'Orders'], ['wishlist', 'Wishlist'], ['profile', 'Profile']] as const

export default async function Account({ searchParams }: { searchParams: Promise<{ tab?: string }> }) {
  const user = await currentUser()
  const wanted = (await searchParams).tab
  if (!user) redirect(`/login?next=${encodeURIComponent(wanted ? `/account?tab=${wanted}` : '/account')}`)
  const tab = TABS.find(([id]) => id === wanted)?.[0] ?? 'orders'
  return (
    <div className="shell min-h-[60svh] pb-24 pt-10">
      <div className="flex flex-wrap items-end justify-between gap-4"><h1 className="page-title">Hello, {user.name.split(' ')[0]}</h1><SignOut /></div>
      <nav aria-label="Account" className="mb-8 mt-6 flex gap-7 border-b border-ink/15">
        {TABS.map(([id, label]) => <Link key={id} href={`/account?tab=${id}`} aria-current={id === tab ? 'page' : undefined} className={`-mb-px border-b-2 py-3 ${id === tab ? 'border-brass' : 'border-transparent text-stone hover:text-ink'}`}>{label}</Link>)}
      </nav>
      {tab === 'orders' && <Orders userId={user.id} />}
      {tab === 'wishlist' && <Wishlist userId={user.id} />}
      {tab === 'profile' && <ProfileForm user={user} />}
    </div>
  )
}

const Empty = ({ text }: { text: string }) => <div className="card flex flex-col items-center gap-5 px-6 py-16 text-center"><p className="text-stone">{text}</p><Link href="/" className="btn">Visit the boutique</Link></div>

async function Orders({ userId }: { userId: string }) {
  const orders = await listOrders({ userId })
  if (!orders.length) return <Empty text="You have no orders yet. When you buy something, you can follow it here." />
  return (
    <ul>
      {orders.map(o => (
        <li key={o.id} className="border-t border-ink/15 first:border-t-0">
          <Link href={`/account/orders/${o.id}`} className="flex flex-wrap items-center gap-x-6 gap-y-3 py-5 hover:text-brass" data-testid="order-row">
            <span className="flex -space-x-4">{o.items.slice(0, 3).map((i, n) => <span key={n} className="grid h-16 w-16 place-items-center rounded-full border-2 border-ivory bg-plaster p-2"><img src={i.image} alt="" className="max-h-full object-contain" /></span>)}</span>
            <span className="min-w-52 flex-1"><span className="block font-medium">{o.items.map(i => i.name).join(', ')}</span><span className="text-stone">Order {shortOrderId(o.id)}, {formatDate(o.createdAt)}</span></span>
            <OrderBadge status={o.status} /><span className="tabular-nums">{money(o.total)}</span>
          </Link>
        </li>
      ))}
    </ul>
  )
}

async function Wishlist({ userId }: { userId: string }) {
  const ids = (await db.query('SELECT product_id FROM wishlist_items WHERE user_id = $1 ORDER BY created_at DESC', [userId])).rows.map(r => r.product_id as string)
  const products = ids.length ? await listProducts({ ids }) : []
  if (!products.length) return <Empty text="Nothing saved yet. Tap the heart on any piece to keep it here." />
  return <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">{products.map(p => <ProductCard key={p.id} product={p} />)}</div>
}
