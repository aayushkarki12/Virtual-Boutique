'use client'
import { useState } from 'react'
import type { User } from '@/lib/types'
import { api, useStore } from './StoreProvider'

export default function ProfileForm({ user }: { user: User }) {
  const { toast, refresh } = useStore()
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const form = e.currentTarget
    const data = Object.fromEntries(new FormData(form))
    if (!data.newPassword) { delete data.newPassword; delete data.currentPassword }
    setBusy(true)
    setError(null)
    try {
      await api('/api/me', 'PATCH', data)
      form.querySelectorAll<HTMLInputElement>('[type=password]').forEach(i => { i.value = '' })
      toast('Your details are saved.')
      refresh()
    } catch (err) { setError((err as Error).message) }
    setBusy(false)
  }
  const field = (name: keyof User, label: string, autoComplete: string, required = false) => <label className="field"><span>{label}</span><input className="input" name={name} defaultValue={user[name]} autoComplete={autoComplete} required={required} /></label>
  return (
    <form onSubmit={submit} className="max-w-2xl">
      <div className="grid gap-5 sm:grid-cols-2">
        {field('name', 'Full name', 'name', true)}
        <label className="field"><span>Email</span><input className="input opacity-70" value={user.email} readOnly /></label>
        {field('phone', 'Phone', 'tel')}{field('address', 'Street address', 'street-address')}{field('city', 'City', 'address-level2')}{field('postcode', 'Postcode', 'postal-code')}{field('country', 'Country', 'country-name')}
      </div>
      <h2 className="mb-4 mt-10 text-2xl">Change password</h2>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="field"><span>Current password</span><input className="input" type="password" name="currentPassword" autoComplete="current-password" /></label>
        <label className="field"><span>New password (at least 8 characters)</span><input className="input" type="password" name="newPassword" autoComplete="new-password" minLength={8} /></label>
      </div>
      {error && <p role="alert" className="mt-5 text-garnet">{error}</p>}
      <button className="btn mt-8" disabled={busy}>{busy ? 'Saving' : 'Save changes'}</button>
    </form>
  )
}
