import { after } from 'next/server'
import { z } from 'zod'
import { ApiError, body, requireUser, route } from '@/lib/api'
import { checkPassword, currentUser, hashPassword } from '@/lib/auth'
import { findCartId, readCart } from '@/lib/cart'
import { db } from '@/lib/db'
import { sweepAbandoned } from '@/lib/orders'

/** Everything the page header needs, in one request. */
export const GET = route(async () => {
  after(sweepAbandoned)
  const user = await currentUser()
  const [cart, wishlist] = await Promise.all([
    findCartId().then(id => readCart(id)),
    user ? db.query('SELECT product_id FROM wishlist_items WHERE user_id = $1', [user.id]) : null
  ])
  return { user, cart, wishlist: wishlist?.rows.map(r => r.product_id) ?? [] }
})

const text = (max: number) => z.string().trim().max(max)
const input = z.object({
  name: z.string().trim().min(2, 'Enter your name.').max(100),
  phone: text(30), address: text(200), city: text(80), postcode: text(20), country: text(80),
  currentPassword: z.string().max(200).optional(),
  newPassword: z.string().min(8, 'Use at least 8 characters for the new password.').max(72).optional()
})

export const PATCH = route(async req => {
  const user = await requireUser()
  const data = await body(req, input)
  if (data.newPassword) {
    if (!(await checkPassword(user.email, data.currentPassword ?? ''))) throw new ApiError('Your current password is not correct.', 403)
    await db.query('UPDATE users SET password_hash = $2 WHERE id = $1', [user.id, await hashPassword(data.newPassword)])
  }
  await db.query('UPDATE users SET name = $2, phone = $3, address = $4, city = $5, postcode = $6, country = $7 WHERE id = $1',
    [user.id, data.name, data.phone, data.address, data.city, data.postcode, data.country])
})
