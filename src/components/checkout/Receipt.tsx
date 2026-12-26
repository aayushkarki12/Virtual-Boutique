'use client'
/* Reused from the E-commerce project. With `animate` the receipt prints out of
   the slot; without it (order history) it is shown straight away. The stamp
   follows the order's real payment state. */
import Link from 'next/link'
import { SITE_NAME, formatDate, money, shortOrderId } from '@/lib/config'
import { STATUS_LABELS, type Order } from '@/lib/types'

/** Decorative barcode derived from the order id. */
function Barcode({ value }: { value: string }) {
  return (
    <div className="receipt-barcode" aria-hidden="true">
      {value.replace(/-/g, '').split('').map((char, i) => {
        const n = parseInt(char, 16)
        return <span key={i} style={{ width: (n % 3) + 1, marginRight: (n % 2) + 1 }} />
      })}
    </div>
  )
}

const Row = ({ label, value, bold }: { label: string; value: string; bold?: boolean }) => (
  <div className={`flex justify-between gap-4 ${bold ? 'text-base font-bold' : ''}`}><span>{label}</span><span>{value}</span></div>
)

export default function Receipt({ order, animate = false }: { order: Order; animate?: boolean }) {
  const paid = !!order.paidAt && !order.refundedAt
  const stamp = order.refundedAt ? 'REFUNDED' : order.status === 'cancelled' ? 'VOID' : paid ? 'PAID' : null
  return (
    <div className={`flex flex-col items-center py-8 ${animate ? '' : 'receipt-static'}`}>
      {animate && (
        <>
          <h1 className="receipt-fade mb-2 text-center text-4xl" style={{ animationDelay: '3.2s' }}>Thank you, {order.name.split(' ')[0]}</h1>
          <p className="receipt-fade mb-10 max-w-md px-4 text-center text-stone" style={{ animationDelay: '3.4s' }}>
            {paid ? 'Your payment went through and your order is confirmed.' : `Your order is confirmed. Please have ${money(order.total)} ready when it arrives.`}
          </p>
        </>
      )}
      <div className="receipt-printer" aria-hidden="true"><div className="receipt-printer-light" /></div>
      <div className="receipt-feed">
        <div className="receipt-paper" role="region" aria-label="Order receipt">
          <div className="mb-4 text-center">
            <p style={{ fontFamily: 'var(--font-display)', fontSize: 24, letterSpacing: '.08em' }}>{SITE_NAME}</p>
            <p className="receipt-muted">{formatDate(order.createdAt)}</p>
          </div>
          <div className="receipt-divider" />
          <Row label="ORDER" value={`#${shortOrderId(order.id)}`} />
          {!animate && <Row label="STATUS" value={STATUS_LABELS[order.status].toUpperCase()} />}
          <div className="receipt-divider" />
          <div className="space-y-2">
            {order.items.map((item, i) => (
              <div key={i}>
                <div className="flex justify-between gap-4"><span>{item.name}</span><span>{money(item.price * item.quantity)}</span></div>
                <p className="receipt-muted">{item.variantName}{item.quantity > 1 ? ` · ${item.quantity} × ${money(item.price)}` : ''}</p>
              </div>
            ))}
          </div>
          <div className="receipt-divider" />
          <Row label="Subtotal" value={money(order.subtotal)} />
          {order.discount > 0 && <Row label={`Discount ${order.discountCode ?? ''}`} value={`-${money(order.discount)}`} />}
          <Row label="Delivery" value="FREE" />
          <div className="receipt-divider" />
          <Row label="TOTAL" value={money(order.total)} bold />
          <div className="receipt-divider" />
          {order.card
            ? <Row label="Paid with" value={`${order.card.brand.toUpperCase()} •••• ${order.card.last4}`} />
            : <Row label="Payment" value={order.paymentMethod === 'card' ? 'CARD' : paid ? 'CASH, PAID' : 'CASH ON DELIVERY'} />}
          <div className="mt-3">
            <p className="receipt-muted">DELIVER TO</p>
            <p>{order.name}</p>
            <p>{order.address}</p>
            <p>{[order.city, order.postcode].filter(Boolean).join(' ')}</p>
            <p>{order.country}</p>
            <p>{order.phone}</p>
          </div>
          <Barcode value={order.id} />
          <p className="receipt-muted text-center">THANK YOU FOR YOUR VISIT</p>
          {stamp && <div className="receipt-stamp">{stamp}</div>}
        </div>
      </div>
      <div className="receipt-fade receipt-actions mt-10 flex flex-wrap justify-center gap-3" style={{ animationDelay: '3.6s' }}>
        <button onClick={() => window.print()} className="btn">Print receipt</button>
        {animate && <Link href={`/account/orders/${order.id}`} className="btn btn-quiet">Track this order</Link>}
        {animate && <Link href="/" className="btn btn-quiet">Back to the boutique</Link>}
      </div>
    </div>
  )
}
