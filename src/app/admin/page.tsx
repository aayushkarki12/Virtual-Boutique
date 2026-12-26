import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import Categories from '@/components/admin/Categories'
import OrderActions from '@/components/admin/OrderActions'
import Products from '@/components/admin/Products'
import SalesChart from '@/components/admin/SalesChart'
import OrderBadge from '@/components/store/OrderBadge'
import { currentUser } from '@/lib/auth'
import { formatDate, money, shortOrderId } from '@/lib/config'
import { listCustomers, listOrders, salesOverview } from '@/lib/orders'
import { listCategories, listProducts } from '@/lib/products'
import { STATUS_LABELS, type OrderStatus } from '@/lib/types'

export const metadata: Metadata = { title: 'Admin' }
const TABS = [['overview', 'Overview'], ['orders', 'Orders'], ['products', 'Products'], ['categories', 'Categories'], ['customers', 'Customers']] as const

export default async function Admin({ searchParams }: { searchParams: Promise<{ tab?: string; status?: string }> }) {
  const user = await currentUser()
  if (!user) redirect('/login?next=/admin')
  if (user.role !== 'admin') notFound()
  const { tab: wanted, status } = await searchParams
  const tab = TABS.find(([id]) => id === wanted)?.[0] ?? 'overview'
  return (
    <div className="shell min-h-[70svh] pb-28 pt-10">
      <h1 className="page-title">Back office</h1>
      <nav aria-label="Admin" className="mb-8 mt-6 flex gap-7 overflow-x-auto border-b border-ink/15">
        {TABS.map(([id, label]) => <Link key={id} href={`/admin?tab=${id}`} aria-current={id === tab ? 'page' : undefined} className={`shrink-0 border-b-2 py-3 ${id === tab ? 'border-brass' : 'border-transparent text-stone hover:text-ink'}`}>{label}</Link>)}
      </nav>
      {tab === 'overview' && <Overview />}
      {tab === 'orders' && <Orders status={status && status in STATUS_LABELS ? (status as OrderStatus) : undefined} />}
      {tab === 'products' && <Products products={await listProducts({ includeHidden: true, sort: 'newest' })} categories={await listCategories()} />}
      {tab === 'categories' && <Categories categories={await listCategories()} />}
      {tab === 'customers' && <Customers />}
    </div>
  )
}

async function Overview() {
  const s = await salesOverview()
  const month = s.days.reduce((n, d) => n + d.revenue, 0)
  const facts: [string, string | number, string][] = [['Paid orders', s.paidOrders, '/admin?tab=orders'], ['To ship', s.toShip, '/admin?tab=orders&status=confirmed'], ['Customers', s.customers, '/admin?tab=customers'], ['Low or out of stock', s.lowStock, '/admin?tab=products']]
  return (
    <div className="space-y-14">
      <div className="flex flex-wrap items-end gap-x-14 gap-y-6">
        <div><p className="text-stone">Total revenue</p><p className="text-5xl font-medium" data-testid="revenue">{money(s.revenue)}</p></div>
        {facts.map(([label, value, href]) => <Link key={label} href={href} className="hover:text-brass"><p className="text-stone">{label}</p><p className="text-2xl font-medium">{value}</p></Link>)}
      </div>
      <SalesChart days={s.days} total={month} />
      <div className="grid gap-12 lg:grid-cols-2">
        <section><h2 className="mb-3 text-2xl">Best sellers</h2>
          {s.top.length ? <table className="table"><thead><tr><th>Piece</th><th>Sold</th><th>Before discounts</th></tr></thead><tbody>{s.top.map(t => <tr key={t.name}><td>{t.name}</td><td>{t.sold}</td><td className="tabular-nums">{money(t.revenue)}</td></tr>)}</tbody></table> : <p className="text-stone">Nothing sold yet.</p>}
        </section>
        <section><h2 className="mb-3 text-2xl">Running low</h2>
          {s.low.length ? <table className="table"><thead><tr><th>Piece</th><th>Option</th><th>Left</th></tr></thead><tbody>{s.low.map(l => <tr key={l.name + l.variant}><td>{l.name}</td><td>{l.variant}</td><td>{l.stock || 'Sold out'}</td></tr>)}</tbody></table> : <p className="text-stone">Everything is well stocked.</p>}
        </section>
      </div>
    </div>
  )
}

async function Orders({ status }: { status?: OrderStatus }) {
  const orders = await listOrders({ status })
  return (
    <>
      <nav aria-label="Filter by status" className="mb-6 flex flex-wrap gap-2">
        {([undefined, ...Object.keys(STATUS_LABELS)] as (OrderStatus | undefined)[]).map(s => <Link key={s ?? 'all'} href={`/admin?tab=orders${s ? `&status=${s}` : ''}`} aria-current={s === status ? 'true' : undefined} className={`btn btn-small ${s === status ? '' : 'btn-quiet'}`}>{s ? STATUS_LABELS[s] : 'All'}</Link>)}
      </nav>
      {!orders.length && <p className="card px-6 py-14 text-center text-stone">No orders here.</p>}
      <ul>
        {orders.map(o => (
          <li key={o.id} className="flex flex-wrap items-center gap-x-6 gap-y-3 border-t border-ink/15 py-4" data-testid="admin-order">
            <div className="min-w-56 flex-1"><Link className="link font-medium" href={`/account/orders/${o.id}`}>Order {shortOrderId(o.id)}</Link><p className="text-stone">{formatDate(o.createdAt)}, {o.name}, {o.city}</p><p className="text-sm text-stone">{o.items.map(i => `${i.quantity} × ${i.name}`).join(', ')}</p></div>
            <div className="w-36"><p className="tabular-nums">{money(o.total)}</p><p className="text-sm text-stone">{o.refundedAt ? 'Refunded' : o.paidAt ? 'Paid' : o.paymentMethod === 'card' ? 'Not paid' : 'Pay on delivery'}</p></div>
            <OrderBadge status={o.status} />
            <OrderActions id={o.id} status={o.status} paidByCard={!!o.paidAt && o.paymentMethod === 'card'} />
          </li>
        ))}
      </ul>
    </>
  )
}

async function Customers() {
  const customers = await listCustomers()
  return (
    <div className="overflow-x-auto"><table className="table min-w-[720px]"><thead><tr><th>Name</th><th>Email</th><th>Phone</th><th>Place</th><th>Joined</th><th>Orders</th><th>Spent</th></tr></thead>
      <tbody>{customers.map(c => <tr key={c.id}><td>{c.name}{c.role === 'admin' && <span className="text-stone"> (admin)</span>}</td><td>{c.email}</td><td>{c.phone || 'Not given'}</td><td>{c.place || 'Not given'}</td><td>{formatDate(c.joined)}</td><td>{c.orders}</td><td className="tabular-nums">{money(c.spent)}</td></tr>)}</tbody></table></div>
  )
}
