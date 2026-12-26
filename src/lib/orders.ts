import 'server-only'
import Stripe from 'stripe'
import { z } from 'zod'
import { ApiError } from './api'
import { readCart } from './cart'
import { CURRENCY } from './config'
import { db, transaction, type Db } from './db'
import { NEXT_STATUSES, type Order, type OrderStatus, type User } from './types'

const HOLD_MINUTES = 30

let client: Stripe | undefined
export function stripe() {
  if (!process.env.STRIPE_SECRET_KEY) throw new ApiError('Card payments are not set up yet.', 503)
  return (client ??= new Stripe(process.env.STRIPE_SECRET_KEY))
}

const SELECT = `
  SELECT o.*,
    COALESCE((SELECT json_agg(json_build_object('productId', i.product_id, 'name', i.name, 'variantName', i.variant_name, 'image', i.image,
      'price', i.unit_cents, 'quantity', i.quantity) ORDER BY i.id) FROM order_items i WHERE i.order_id = o.id), '[]') AS items,
    COALESCE((SELECT json_agg(json_build_object('status', e.status, 'at', e.created_at) ORDER BY e.id) FROM order_events e WHERE e.order_id = o.id), '[]') AS events
  FROM orders o`

const toOrder = (r: any): Order => ({
  id: r.id, userId: r.user_id, email: r.email, name: r.name, phone: r.phone, address: r.address, city: r.city, postcode: r.postcode, country: r.country,
  subtotal: r.subtotal_cents, discount: r.discount_cents, discountCode: r.discount_code, total: r.total_cents,
  paymentMethod: r.payment_method, status: r.status, card: r.card_last4 ? { brand: r.card_brand, last4: r.card_last4 } : null,
  paidAt: r.paid_at?.toISOString() ?? null, refundedAt: r.refunded_at?.toISOString() ?? null, createdAt: r.created_at.toISOString(),
  items: r.items, events: r.events
})

export async function getOrder(id: string): Promise<Order | null> {
  if (!z.uuid().safeParse(id).success) return null
  const { rows } = await db.query(`${SELECT} WHERE o.id = $1`, [id])
  return rows[0] ? toOrder(rows[0]) : null
}

export async function listOrders({ userId, status }: { userId?: string; status?: string } = {}): Promise<Order[]> {
  const { rows } = await db.query(
    `${SELECT} WHERE ($1::uuid IS NULL OR o.user_id = $1) AND ($2::text IS NULL OR o.status = $2) ORDER BY o.created_at DESC LIMIT 300`, [userId ?? null, status ?? null])
  return rows.map(toOrder)
}

const addEvent = (tx: Db, id: string, status: OrderStatus) => tx.query('INSERT INTO order_events (order_id, status) VALUES ($1, $2)', [id, status])

const restock = (tx: Db, id: string) =>
  tx.query('UPDATE product_variants v SET stock = v.stock + i.quantity FROM order_items i WHERE i.order_id = $1 AND i.variant_id = v.id', [id])

export const checkoutInput = z.object({
  name: z.string().trim().min(2, 'Enter your full name.').max(100),
  email: z.email('Enter a valid email address.').max(200),
  phone: z.string().trim().max(30).refine(p => p.replace(/\D/g, '').length >= 7, 'Enter a valid phone number.'),
  address: z.string().trim().min(4, 'Enter your street address.').max(200),
  city: z.string().trim().min(2, 'Enter your city.').max(80),
  postcode: z.string().trim().max(20).default(''),
  country: z.string().trim().min(2, 'Enter your country.').max(80),
  paymentMethod: z.enum(['card', 'cash_on_delivery']),
  // What the customer saw on the review step; refuses to charge a different amount.
  expectedTotal: z.number().int()
})

/** Holds the stock and creates the order. Card orders still need to be paid. */
export async function createOrder(user: User, input: z.infer<typeof checkoutInput>): Promise<{ order: Order; clientSecret: string | null }> {
  // A customer has one attempt open at a time: release earlier unpaid ones.
  const open = await db.query("SELECT id FROM orders WHERE user_id = $1 AND status = 'awaiting_payment'", [user.id])
  for (const { id } of open.rows) {
    const settled = await settleUnpaid(id)
    if (settled?.status === 'confirmed') throw new ApiError('Your last payment went through. You can find the order in your account.', 409)
  }

  const isCard = input.paymentMethod === 'card'
  if (isCard) stripe()

  const orderId = await transaction(async tx => {
    // Locking the cart makes a double click wait, then find it empty.
    const { rows } = await tx.query('SELECT id FROM carts WHERE user_id = $1 FOR UPDATE', [user.id])
    const cartId: string | undefined = rows[0]?.id
    const cart = await readCart(cartId ?? null, tx)
    if (!cartId || !cart.items.length) throw new ApiError('Your cart is empty.', 409)
    if (cart.total !== input.expectedTotal) throw new ApiError('Prices in your cart have changed. Please review it again.', 409)

    for (const item of [...cart.items].sort((a, b) => a.variantId.localeCompare(b.variantId))) {
      const { rowCount } = await tx.query('UPDATE product_variants SET stock = stock - $2 WHERE id = $1 AND stock >= $2', [item.variantId, item.quantity])
      if (!rowCount) throw new ApiError(`${item.name} (${item.variantName}) does not have enough stock left. Please update your cart.`, 409)
    }
    const status: OrderStatus = isCard ? 'awaiting_payment' : 'confirmed'
    const { rows: [order] } = await tx.query(
      `INSERT INTO orders (user_id, cart_id, email, name, phone, address, city, postcode, country, subtotal_cents, discount_cents, discount_code, total_cents, payment_method, status)
       VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15) RETURNING id`,
      [user.id, cartId, input.email, input.name, input.phone, input.address, input.city, input.postcode, input.country,
        cart.subtotal, cart.discount?.amount ?? 0, cart.discount?.code ?? null, cart.total, input.paymentMethod, status])
    for (const i of cart.items) {
      await tx.query('INSERT INTO order_items (order_id, product_id, variant_id, name, variant_name, image, unit_cents, quantity) VALUES ($1, $2, $3, $4, $5, $6, $7, $8)',
        [order.id, i.productId, i.variantId, i.name, i.variantName, i.image, i.price, i.quantity])
    }
    await addEvent(tx, order.id, status)
    if (!isCard) await emptyCart(tx, cartId)
    await tx.query('UPDATE users SET phone = $2, address = $3, city = $4, postcode = $5, country = $6 WHERE id = $1',
      [user.id, input.phone, input.address, input.city, input.postcode, input.country])
    return order.id as string
  })

  let clientSecret: string | null = null
  if (isCard) {
    const order = (await getOrder(orderId))!
    try {
      const intent = await stripe().paymentIntents.create(
        { amount: order.total, currency: CURRENCY, allowed_payment_method_types: ['card'], receipt_email: order.email, metadata: { orderId } },
        { idempotencyKey: `order-${orderId}` })
      await db.query('UPDATE orders SET payment_intent_id = $2 WHERE id = $1', [orderId, intent.id])
      clientSecret = intent.client_secret
    } catch (err) {
      await cancelUnpaid(orderId)
      console.error('Stripe:', err)
      throw new ApiError('We could not reach the payment provider. You have not been charged.', 502)
    }
  }
  return { order: (await getOrder(orderId))!, clientSecret }
}

async function emptyCart(tx: Db, cartId: string) {
  await tx.query('DELETE FROM cart_items WHERE cart_id = $1', [cartId])
  await tx.query('UPDATE carts SET discount_code = NULL WHERE id = $1', [cartId])
}

async function cancelUnpaid(id: string) {
  await transaction(async tx => {
    const { rowCount } = await tx.query("UPDATE orders SET status = 'cancelled', updated_at = now() WHERE id = $1 AND status = 'awaiting_payment'", [id])
    if (!rowCount) return
    await restock(tx, id)
    await addEvent(tx, id, 'cancelled')
  })
}

/** Asks Stripe whether an order was paid. This is the only way a card order becomes confirmed. */
export async function syncPayment(id: string): Promise<Order | null> {
  const { rows } = await db.query('SELECT status, payment_intent_id, total_cents FROM orders WHERE id = $1', [id])
  const row = rows[0]
  if (row?.status === 'awaiting_payment' && row.payment_intent_id) {
    const intent = await stripe().paymentIntents.retrieve(row.payment_intent_id, { expand: ['payment_method'] })
    if (intent.status === 'succeeded' && intent.amount_received === row.total_cents) {
      const method = intent.payment_method
      const card = method && typeof method !== 'string' ? method.card : null
      await transaction(async tx => {
        const paid = await tx.query(
          `UPDATE orders SET status = 'confirmed', paid_at = now(), card_brand = $2, card_last4 = $3, updated_at = now()
           WHERE id = $1 AND status = 'awaiting_payment' RETURNING cart_id`, [id, card?.brand ?? null, card?.last4 ?? null])
        if (!paid.rowCount) return
        await addEvent(tx, id, 'confirmed')
        if (paid.rows[0].cart_id) await emptyCart(tx, paid.rows[0].cart_id)
      })
    }
  }
  return getOrder(id)
}

/** Closes an unpaid order. The payment is cancelled at Stripe first, so it can't be charged after the stock is released. */
export async function settleUnpaid(id: string): Promise<Order | null> {
  const order = await syncPayment(id)
  if (order?.status !== 'awaiting_payment') return order
  const { rows } = await db.query('SELECT payment_intent_id FROM orders WHERE id = $1', [id])
  if (rows[0]?.payment_intent_id) {
    try {
      await stripe().paymentIntents.cancel(rows[0].payment_intent_id)
    } catch (err) {
      const intent = await stripe().paymentIntents.retrieve(rows[0].payment_intent_id)
      if (intent.status === 'succeeded') return syncPayment(id)
      if (intent.status !== 'canceled') throw err
    }
  }
  await cancelUnpaid(id)
  return getOrder(id)
}

/** Releases stock held by abandoned checkouts. Runs at most once a minute. */
let lastSweep = 0
export async function sweepAbandoned() {
  if (Date.now() - lastSweep < 60_000) return
  lastSweep = Date.now()
  const { rows } = await db.query("SELECT id FROM orders WHERE status = 'awaiting_payment' AND created_at < now() - make_interval(mins => $1) LIMIT 20", [HOLD_MINUTES])
  for (const { id } of rows) await settleUnpaid(id).catch(err => console.error('Could not release order', id, err))
}

export async function setOrderStatus(id: string, status: OrderStatus): Promise<Order> {
  const order = await getOrder(id)
  if (!order) throw new ApiError('Order not found.', 404)
  if (!NEXT_STATUSES[order.status].includes(status)) throw new ApiError(`This order is ${order.status.replace('_', ' ')} and can't be changed to ${status}.`, 409)
  if (order.status === 'awaiting_payment') {
    const settled = (await settleUnpaid(id))!
    if (settled.status !== 'cancelled') throw new ApiError('This order has just been paid. Refresh to see it.', 409)
    return settled
  }
  await transaction(async tx => {
    const { rows } = await tx.query('SELECT status, payment_intent_id, paid_at FROM orders WHERE id = $1 FOR UPDATE', [id])
    if (rows[0].status !== order.status) throw new ApiError('This order was just updated. Refresh and try again.', 409)
    const refund = status === 'cancelled' && rows[0].payment_intent_id && rows[0].paid_at
    if (refund) await stripe().refunds.create({ payment_intent: rows[0].payment_intent_id }, { idempotencyKey: `refund-${id}` })
    if (status === 'cancelled') await restock(tx, id)
    await tx.query(
      `UPDATE orders SET status = $2, updated_at = now(), refunded_at = CASE WHEN $3 THEN now() ELSE refunded_at END,
         paid_at = CASE WHEN $2 = 'delivered' THEN COALESCE(paid_at, now()) ELSE paid_at END WHERE id = $1`, [id, status, !!refund])
    await addEvent(tx, id, status)
  })
  return (await getOrder(id))!
}

/* ---------- Admin figures. Revenue counts orders once they are paid and not refunded. ---------- */

export async function salesOverview() {
  const earned = "paid_at IS NOT NULL AND refunded_at IS NULL AND status <> 'cancelled'"
  const [totals, days, top, sections] = await Promise.all([
    db.query(`SELECT COALESCE(sum(total_cents) FILTER (WHERE ${earned}), 0)::bigint AS revenue, count(*) FILTER (WHERE ${earned})::int AS paid_orders,
        count(*) FILTER (WHERE status = 'confirmed')::int AS to_ship, (SELECT count(*)::int FROM users WHERE role = 'customer') AS customers,
        (SELECT count(*)::int FROM product_variants v JOIN products p ON p.id = v.product_id WHERE p.is_active AND v.stock <= 2) AS low_stock FROM orders`),
    db.query(`SELECT to_char(d, 'YYYY-MM-DD') AS day, COALESCE(sum(o.total_cents), 0)::bigint AS revenue, count(o.id)::int AS orders
        FROM generate_series(current_date - 29, current_date, '1 day') d LEFT JOIN orders o ON o.paid_at::date = d::date AND o.refunded_at IS NULL AND o.status <> 'cancelled'
        GROUP BY d ORDER BY d`),
    db.query(`SELECT i.name, sum(i.quantity)::int AS sold, sum(i.quantity * i.unit_cents)::bigint AS revenue FROM order_items i JOIN orders o ON o.id = i.order_id
        WHERE ${earned} GROUP BY i.name ORDER BY revenue DESC LIMIT 6`),
    db.query(`SELECT p.name, v.name AS variant, v.stock FROM product_variants v JOIN products p ON p.id = v.product_id WHERE p.is_active AND v.stock <= 2 ORDER BY v.stock, p.name LIMIT 8`)
  ])
  const t = totals.rows[0]
  return {
    revenue: Number(t.revenue), paidOrders: t.paid_orders as number, toShip: t.to_ship as number, customers: t.customers as number, lowStock: t.low_stock as number,
    days: days.rows.map(r => ({ day: r.day as string, revenue: Number(r.revenue), orders: r.orders as number })),
    top: top.rows.map(r => ({ name: r.name as string, sold: r.sold as number, revenue: Number(r.revenue) })),
    low: sections.rows as { name: string; variant: string; stock: number }[]
  }
}

export async function listCustomers() {
  const { rows } = await db.query(
    `SELECT u.id, u.name, u.email, u.role, u.phone, u.city, u.country, u.created_at, count(o.id)::int AS orders,
       COALESCE(sum(o.total_cents) FILTER (WHERE o.paid_at IS NOT NULL AND o.refunded_at IS NULL AND o.status <> 'cancelled'), 0)::bigint AS spent
     FROM users u LEFT JOIN orders o ON o.user_id = u.id GROUP BY u.id ORDER BY u.created_at DESC LIMIT 500`)
  return rows.map(r => ({ id: r.id as string, name: r.name as string, email: r.email as string, role: r.role as string, phone: r.phone as string,
    place: [r.city, r.country].filter(Boolean).join(', '), joined: r.created_at.toISOString() as string, orders: r.orders as number, spent: Number(r.spent) }))
}
