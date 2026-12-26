import 'server-only'
import { cookies } from 'next/headers'
import { z } from 'zod'
import { ApiError } from './api'
import { cookieOptions, currentUser } from './auth'
import { db, transaction, type Db } from './db'
import type { Cart } from './types'

const COOKIE = 'boutique_cart'

async function guestCartId(tx: Db = db): Promise<string | null> {
  const id = (await cookies()).get(COOKIE)?.value
  if (!id || !z.uuid().safeParse(id).success) return null
  const { rows } = await tx.query('SELECT id FROM carts WHERE id = $1 AND user_id IS NULL', [id])
  return rows[0]?.id ?? null
}

export async function findCartId(): Promise<string | null> {
  const user = await currentUser()
  if (!user) return guestCartId()
  const { rows } = await db.query('SELECT id FROM carts WHERE user_id = $1', [user.id])
  return rows[0]?.id ?? null
}

async function ensureUserCart(tx: Db, userId: string): Promise<string> {
  const { rows } = await tx.query('INSERT INTO carts (user_id) VALUES ($1) ON CONFLICT (user_id) DO UPDATE SET updated_at = now() RETURNING id', [userId])
  return rows[0].id
}

async function ensureCart(): Promise<string> {
  const user = await currentUser()
  if (user) return ensureUserCart(db, user.id)
  const existing = await guestCartId()
  if (existing) return existing
  const { rows } = await db.query('INSERT INTO carts DEFAULT VALUES RETURNING id')
  ;(await cookies()).set(COOKIE, rows[0].id, { ...cookieOptions, maxAge: 60 * 86400 })
  return rows[0].id
}

/** Totals for a cart. Checkout uses the same function, so the prices always match. */
export async function readCart(cartId: string | null, tx: Db = db): Promise<Cart> {
  const empty: Cart = { items: [], count: 0, subtotal: 0, savings: 0, discount: null, total: 0 }
  if (!cartId) return empty
  const { rows } = await tx.query(
    `SELECT ci.variant_id, ci.quantity, v.name AS variant_name, v.stock, p.id AS product_id, p.slug, p.name, p.price_cents, p.compare_at_cents,
            COALESCE(v.image, (SELECT url FROM product_images i WHERE i.product_id = p.id ORDER BY i.position LIMIT 1), '') AS image
     FROM cart_items ci JOIN product_variants v ON v.id = ci.variant_id JOIN products p ON p.id = v.product_id
     WHERE ci.cart_id = $1 AND p.is_active ORDER BY ci.added_at, v.id`, [cartId])
  if (!rows.length) return empty
  const items = rows.map(r => ({
    variantId: r.variant_id, productId: r.product_id, slug: r.slug, name: r.name, variantName: r.variant_name, image: r.image,
    price: r.price_cents, compareAt: r.compare_at_cents, quantity: r.quantity, stock: r.stock
  }))
  const subtotal = items.reduce((sum, i) => sum + i.price * i.quantity, 0)
  const savings = items.reduce((sum, i) => sum + (i.compareAt ? (i.compareAt - i.price) * i.quantity : 0), 0)
  const code = (await tx.query(
    'SELECT d.code, d.percent FROM carts c JOIN discounts d ON d.code = c.discount_code WHERE c.id = $1 AND d.is_active AND d.min_cents <= $2', [cartId, subtotal])).rows[0]
  const discount = code ? { code: code.code, percent: code.percent, amount: Math.round((subtotal * code.percent) / 100) } : null
  return { items, count: items.reduce((n, i) => n + i.quantity, 0), subtotal, savings, discount, total: subtotal - (discount?.amount ?? 0) }
}

export async function addToCart(variantId: string, quantity: number) {
  const { rows } = await db.query('SELECT v.stock FROM product_variants v JOIN products p ON p.id = v.product_id WHERE v.id = $1 AND p.is_active', [variantId])
  if (!rows[0]) throw new ApiError('This piece is no longer available.', 404)
  const stock: number = rows[0].stock
  if (!stock) throw new ApiError('This piece is sold out.', 409)
  const cartId = await ensureCart()
  // One statement, so quick repeated taps can never go over the stock.
  const { rowCount } = await db.query(
    `INSERT INTO cart_items (cart_id, variant_id, quantity) SELECT $1, $2, $3::int WHERE $3::int <= $4::int
     ON CONFLICT (cart_id, variant_id) DO UPDATE SET quantity = cart_items.quantity + $3 WHERE cart_items.quantity + $3 <= $4`,
    [cartId, variantId, quantity, stock])
  if (!rowCount) throw new ApiError(stock === 1 ? 'Only one is available.' : `Only ${stock} are available, including any already in your cart.`, 409)
  return readCart(cartId)
}

export async function setQuantity(variantId: string, quantity: number) {
  const cartId = await findCartId()
  if (!cartId) throw new ApiError('Your cart is empty.', 404)
  if (quantity === 0) {
    await db.query('DELETE FROM cart_items WHERE cart_id = $1 AND variant_id = $2', [cartId, variantId])
  } else {
    // Lowering is always allowed, even if stock has dropped below the new quantity.
    const { rowCount } = await db.query(
      `UPDATE cart_items ci SET quantity = $3 FROM product_variants v
       WHERE ci.cart_id = $1 AND ci.variant_id = $2 AND v.id = ci.variant_id AND ($3 <= v.stock OR $3 < ci.quantity)`, [cartId, variantId, quantity])
    if (!rowCount) throw new ApiError('No more of this piece are available.', 409)
  }
  return readCart(cartId)
}

export async function setDiscount(code: string | null) {
  const cartId = await findCartId()
  const cart = await readCart(cartId)
  if (!cartId || !cart.items.length) throw new ApiError('Your cart is empty.')
  if (code) {
    const { rows } = await db.query('SELECT code, min_cents FROM discounts WHERE code = $1 AND is_active', [code.toUpperCase()])
    if (!rows[0]) throw new ApiError('That code is not valid.')
    if (cart.subtotal < rows[0].min_cents) throw new ApiError(`That code needs a subtotal of at least $${rows[0].min_cents / 100}.`)
    code = rows[0].code
  }
  await db.query('UPDATE carts SET discount_code = $2 WHERE id = $1', [cartId, code])
  return readCart(cartId)
}

/** On sign-in, moves whatever the guest picked up into their own cart. */
export async function claimGuestCart(userId: string) {
  const guest = await guestCartId()
  if (guest) {
    await transaction(async tx => {
      const cartId = await ensureUserCart(tx, userId)
      await tx.query(
        `INSERT INTO cart_items (cart_id, variant_id, quantity)
         SELECT $1, ci.variant_id, LEAST(ci.quantity, v.stock) FROM cart_items ci JOIN product_variants v ON v.id = ci.variant_id
         WHERE ci.cart_id = $2 AND v.stock > 0
         ON CONFLICT (cart_id, variant_id) DO UPDATE SET quantity = GREATEST(cart_items.quantity, EXCLUDED.quantity)`, [cartId, guest])
      await tx.query('UPDATE carts SET discount_code = COALESCE((SELECT discount_code FROM carts WHERE id = $2), discount_code) WHERE id = $1', [cartId, guest])
      await tx.query('DELETE FROM carts WHERE id = $1', [guest])
    })
  }
  ;(await cookies()).delete(COOKIE)
}
