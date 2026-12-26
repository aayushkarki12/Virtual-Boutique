'use client'
import { useEffect, useRef, type RefObject } from 'react'

/** Keeps keyboard focus inside a panel, closes it on Escape and restores focus afterwards. */
export function useDialog(ref: RefObject<HTMLElement | null>, open: boolean, close: () => void) {
  const latest = useRef(close)
  useEffect(() => { latest.current = close })
  useEffect(() => {
    if (!open) return
    const before = document.activeElement as HTMLElement | null
    ref.current?.focus({ preventScroll: true })
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') return latest.current()
      if (e.key !== 'Tab' || !ref.current) return
      const items = [...ref.current.querySelectorAll<HTMLElement>('a[href], button:not(:disabled), input:not(:disabled), select, textarea')].filter(el => el.offsetParent)
      if (!items.length) return
      const first = items[0], last = items[items.length - 1], at = document.activeElement
      if (e.shiftKey && (at === first || at === ref.current)) { e.preventDefault(); last.focus() }
      else if (!e.shiftKey && at === last) { e.preventDefault(); first.focus() }
    }
    document.addEventListener('keydown', onKey)
    return () => {
      document.removeEventListener('keydown', onKey)
      before?.focus?.({ preventScroll: true })
    }
  }, [open, ref])
}
