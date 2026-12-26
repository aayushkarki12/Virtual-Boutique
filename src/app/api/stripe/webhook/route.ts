import { NextResponse, type NextRequest } from 'next/server'
import { stripe, syncPayment } from '@/lib/orders'

/** Optional safety net: confirms an order even if the customer closes the tab right after paying. */
export async function POST(req: NextRequest) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET
  if (!secret) return NextResponse.json({ error: 'Webhook is not configured.' }, { status: 503 })
  let event
  try {
    event = stripe().webhooks.constructEvent(await req.text(), req.headers.get('stripe-signature') ?? '', secret)
  } catch {
    return NextResponse.json({ error: 'Invalid signature.' }, { status: 400 })
  }
  if (event.type === 'payment_intent.succeeded') {
    const orderId = event.data.object.metadata.orderId
    if (orderId) await syncPayment(orderId)
  }
  return NextResponse.json({ received: true })
}
