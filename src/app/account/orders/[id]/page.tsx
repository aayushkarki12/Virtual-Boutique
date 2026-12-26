import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound, redirect } from 'next/navigation'
import Receipt from '@/components/checkout/Receipt'
import { currentUser } from '@/lib/auth'
import { formatDate, shortOrderId } from '@/lib/config'
import { getOrder } from '@/lib/orders'
import type { OrderStatus } from '@/lib/types'

export const metadata: Metadata = { title: 'Your order' }
const TRACK: [OrderStatus, string, string][] = [['confirmed', 'Confirmed', 'We have your order'], ['shipped', 'Shipped', 'On its way to you'], ['delivered', 'Delivered', 'Enjoy it']]

/** Customers see only their own orders; admins can open any. */
export default async function OrderPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const user = await currentUser()
  if (!user) redirect(`/login?next=${encodeURIComponent(`/account/orders/${id}`)}`)
  const order = await getOrder(id)
  if (!order || (order.userId !== user.id && user.role !== 'admin')) notFound()
  const mine = order.userId === user.id
  return (
    <div className="shell pb-24 pt-8">
      <Link href={mine ? '/account' : '/admin?tab=orders'} className="link text-stone">Back to orders</Link>
      <div className="mt-4 grid gap-10 lg:grid-cols-[1fr_1fr]">
        <div>
          <h1 className="page-title">Order {shortOrderId(order.id)}</h1>
          {order.status === 'cancelled' || order.status === 'awaiting_payment' ? (
            <p className="mt-6 max-w-md text-stone">{order.status === 'cancelled' ? `This order was cancelled.${order.refundedAt ? ' The full amount was refunded to your card.' : ' Nothing was charged.'}` : 'This order is waiting for payment. If it is not paid within 30 minutes, it is cancelled and nothing is charged.'}</p>
          ) : (
            <ol className="mt-10">
              {TRACK.map(([status, title, text], i) => {
                const at = order.events.find(e => e.status === status)?.at
                return (
                  <li key={status} className="relative flex gap-5 pb-10 last:pb-0" data-done={!!at}>
                    {i < 2 && <span className={`absolute left-[11px] top-6 h-full w-0.5 ${order.events.some(e => e.status === TRACK[i + 1][0]) ? 'bg-brass' : 'bg-linen'}`} />}
                    <span className={`relative mt-0.5 h-6 w-6 shrink-0 rounded-full border-2 ${at ? 'border-brass bg-brass' : 'border-linen bg-ivory'}`} />
                    <span className={at ? '' : 'text-stone'}><span className="block text-xl">{title}</span>{at ? `${text}, ${formatDate(at)}` : 'Not yet'}</span>
                  </li>
                )
              })}
            </ol>
          )}
        </div>
        <Receipt order={order} />
      </div>
    </div>
  )
}
