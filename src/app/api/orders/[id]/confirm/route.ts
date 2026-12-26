import { ApiError, requireUser, route, uuid } from '@/lib/api'
import { getOrder, syncPayment } from '@/lib/orders'

/** Called after the browser finishes a card payment. The answer comes from Stripe, not the browser. */
export const POST = route(async (_req, { id }) => {
  const user = await requireUser()
  const order = await getOrder(uuid(id))
  if (!order || order.userId !== user.id) throw new ApiError('Order not found.', 404)
  const synced = await syncPayment(order.id)
  if (synced?.status === 'awaiting_payment') throw new ApiError('The payment has not gone through. You have not been charged.', 402)
  if (synced?.status === 'cancelled') throw new ApiError('This order was cancelled. Please check out again.', 409)
  return { order: synced }
})
