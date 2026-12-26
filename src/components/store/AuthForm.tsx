'use client'
import Link from 'next/link'
import { useState } from 'react'
import { api } from './StoreProvider'

export default function AuthForm({ mode, next }: { mode: 'login' | 'register'; next: string }) {
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const register = mode === 'register'
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    setBusy(true)
    setError(null)
    try {
      await api(`/api/auth/${mode}`, 'POST', Object.fromEntries(new FormData(e.currentTarget)))
      window.location.assign(next) // full load, so every part of the page sees the new session
    } catch (err) {
      setError((err as Error).message)
      setBusy(false)
    }
  }
  return (
    <div className="shell flex justify-center py-14 sm:py-20">
      <div className="w-full max-w-md">
        <h1 className="page-title">{register ? 'Create an account' : 'Welcome back'}</h1>
        <p className="mb-8 mt-3 text-stone">{next === '/checkout' ? 'You need an account to check out, so you can follow your order. Your trolley comes with you.' : register ? 'Keep a wishlist, follow orders and check out faster.' : 'Sign in to see your orders and wishlist.'}</p>
        <form onSubmit={submit} className="space-y-5">
          {register && <label className="field"><span>Name</span><input className="input" name="name" autoComplete="name" required /></label>}
          <label className="field"><span>Email</span><input className="input" name="email" type="email" autoComplete="email" required /></label>
          <label className="field"><span>Password{register ? ' (at least 8 characters)' : ''}</span><input className="input" name="password" type="password" minLength={register ? 8 : undefined} autoComplete={register ? 'new-password' : 'current-password'} required /></label>
          {error && <p role="alert" className="text-garnet">{error}</p>}
          <button className="btn w-full" disabled={busy}>{busy ? 'One moment' : register ? 'Create account' : 'Sign in'}</button>
        </form>
        <p className="mt-6 text-stone">{register ? 'Already have an account?' : 'New here?'} <Link className="link text-ink" href={`/${register ? 'login' : 'register'}?next=${encodeURIComponent(next)}`}>{register ? 'Sign in' : 'Create an account'}</Link></p>
      </div>
    </div>
  )
}
