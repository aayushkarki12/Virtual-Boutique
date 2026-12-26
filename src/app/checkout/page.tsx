import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import Checkout from '@/components/checkout/Checkout'
import { currentUser } from '@/lib/auth'

export const metadata: Metadata = { title: 'Checkout' }

export default async function CheckoutPage() {
  const user = await currentUser()
  if (!user) redirect('/login?next=/checkout')
  return <Checkout user={user} />
}
