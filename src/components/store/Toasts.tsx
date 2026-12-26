'use client'
import { useStore } from './StoreProvider'

export default function Toasts() {
  const { toasts } = useStore()
  return (
    <div className="pointer-events-none fixed inset-x-4 top-20 z-[99] flex flex-col items-center gap-2" role="status" aria-live="polite">
      {toasts.map(t => <div key={t.id} className={`toast ${t.error ? 'is-error' : ''}`}>{t.text}</div>)}
    </div>
  )
}
