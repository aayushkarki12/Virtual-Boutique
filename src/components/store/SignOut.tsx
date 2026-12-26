'use client'
import { api, useStore } from './StoreProvider'

export default function SignOut() {
  const { toast } = useStore()
  return <button className="btn btn-quiet btn-small" onClick={() => api('/api/auth/logout', 'POST').then(() => window.location.assign('/'), err => toast(err.message, true))}>Sign out</button>
}
