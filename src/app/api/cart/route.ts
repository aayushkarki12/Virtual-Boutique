import { z } from 'zod'
import { body, route } from '@/lib/api'
import { addToCart, setQuantity } from '@/lib/cart'

const line = (min: number) => z.object({ variantId: z.uuid(), quantity: z.number().int().min(min).max(99) })

export const POST = route(async req => {
  const { variantId, quantity } = await body(req, line(1))
  return { cart: await addToCart(variantId, quantity) }
})

/** quantity 0 removes the line. */
export const PATCH = route(async req => {
  const { variantId, quantity } = await body(req, line(0))
  return { cart: await setQuantity(variantId, quantity) }
})
