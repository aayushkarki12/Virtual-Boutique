'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { NEXT_STATUSES, type OrderStatus } from '@/lib/types'
import { api, useStore } from '../store/StoreProvider'

const VERBS: Partial<Record<OrderStatus, string>> = { shipped: 'Mark as shipped', delivered: 'Mark as delivered', cancelled: 'Cancel' }

export default function OrderActions({ id, status, paidByCard }: { id: string; status: OrderStatus; paidByCard: boolean }) {
  const router = useRouter()
  const { toast } = useStore()
  const [busy, setBusy] = useState(false)
  const [asking, setAsking] = useState(false)
  const move = async (next: OrderStatus) => {
    setBusy(true)
    try {
      await api(`/api/admin/orders/${id}`, 'PATCH', { status: next })
      toast(next === 'cancelled' ? `Order cancelled${paidByCard ? ' and refunded' : ''}. The pieces are back in stock.` : 'Order updated.')
      router.refresh()
    } catch (err) { toast((err as Error).message, true) }
    setBusy(false)
    setAsking(false)
  }
  return (
    <div className="flex min-w-60 flex-wrap justify-end gap-2">
      {asking ? <>
        <button className="btn btn-small" disabled={busy} onClick={() => move('cancelled')}>{paidByCard ? 'Refund and cancel' : 'Yes, cancel it'}</button>
        <button className="btn btn-small btn-quiet" disabled={busy} onClick={() => setAsking(false)}>Keep order</button>
      </> : NEXT_STATUSES[status].map(s => <button key={s} className={`btn btn-small ${s === 'cancelled' ? 'btn-quiet' : ''}`} disabled={busy} onClick={() => (s === 'cancelled' ? setAsking(true) : move(s))}>{VERBS[s]}</button>)}
    </div>
  )
}
