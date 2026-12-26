import { z } from 'zod'
import { body, route } from '@/lib/api'
import { setDiscount } from '@/lib/cart'

export const PUT = route(async req => {
  const { code } = await body(req, z.object({ code: z.string().trim().min(1, 'Enter a code.').max(40).nullable() }))
  return { cart: await setDiscount(code) }
})
