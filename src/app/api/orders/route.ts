import { body, requireUser, route } from '@/lib/api'
import { checkoutInput, createOrder } from '@/lib/orders'

export const POST = route(async req => {
  const user = await requireUser()
  return createOrder(user, await body(req, checkoutInput))
})
