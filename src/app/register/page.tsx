import type { Metadata } from 'next'
import { redirect } from 'next/navigation'
import AuthForm from '@/components/store/AuthForm'
import { currentUser } from '@/lib/auth'
import { safePath } from '@/lib/config'

export const metadata: Metadata = { title: 'Create an account' }

export default async function Page({ searchParams }: { searchParams: Promise<{ next?: string }> }) {
  const next = safePath((await searchParams).next, '/account')
  if (await currentUser()) redirect(next)
  return <AuthForm mode="register" next={next} />
}
