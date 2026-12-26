import { z } from 'zod'
import { body, requireAdmin, route, uuid } from '@/lib/api'
import { setOrderStatus } from '@/lib/orders'

export const PATCH = route(async (req, { id }) => {
  await requireAdmin()
  const { status } = await body(req, z.object({ status: z.enum(['shipped', 'delivered', 'cancelled']) }))
  return { order: await setOrderStatus(uuid(id), status) }
})
