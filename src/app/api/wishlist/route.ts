import { z } from 'zod'
import { body, requireUser, route } from '@/lib/api'
import { db } from '@/lib/db'

export const PUT = route(async req => {
  const user = await requireUser()
  const { productId, saved } = await body(req, z.object({ productId: z.uuid(), saved: z.boolean() }))
  if (saved) await db.query('INSERT INTO wishlist_items (user_id, product_id) SELECT $1, id FROM products WHERE id = $2 ON CONFLICT DO NOTHING', [user.id, productId])
  else await db.query('DELETE FROM wishlist_items WHERE user_id = $1 AND product_id = $2', [user.id, productId])
})
