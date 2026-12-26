'use client'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useRef, useState } from 'react'
import { money } from '@/lib/config'
import { useStore } from './StoreProvider'
import { useDialog } from './useDialog'

gsap.registerPlugin(useGSAP)

export function Stepper({ value, max, onChange, label, disabled }: { value: number; max: number; onChange: (n: number) => void; label: string; disabled?: boolean }) {
  const button = 'grid h-11 w-11 place-items-center text-lg hover:bg-plaster disabled:opacity-30 disabled:hover:bg-transparent'
  return (
    <div className="inline-flex items-center rounded-[3px] border border-ink/25 bg-[#fffdf9]" role="group" aria-label={`Quantity of ${label}`}>
      <button type="button" className={button} disabled={disabled || value <= 1} onClick={() => onChange(value - 1)} aria-label={`One fewer ${label}`}>−</button>
      <span className="w-8 text-center tabular-nums" aria-live="polite">{value}</span>
      <button type="button" className={button} disabled={disabled || value >= max} onClick={() => onChange(value + 1)} aria-label={`One more ${label}`}>+</button>
    </div>
  )
}

export function DiscountForm() {
  const { cart, setDiscount } = useStore()
  const [code, setCode] = useState('')
  const [error, setError] = useState<string | null>(null)
  if (cart.discount) return null
  return (
    <form className="flex flex-wrap gap-2" onSubmit={async e => { e.preventDefault(); const problem = await setDiscount(code); setError(problem); if (!problem) setCode('') }}>
      <input className="input min-w-0 flex-1" value={code} onChange={e => { setCode(e.target.value); setError(null) }} placeholder="Discount code" aria-label="Discount code" autoCapitalize="characters" />
      <button className="btn btn-quiet" disabled={!code.trim()}>Apply</button>
      {error && <p role="alert" className="w-full text-sm text-garnet">{error}</p>}
    </form>
  )
}

export function Totals() {
  const { cart, setDiscount } = useStore()
  return (
    <dl className="space-y-2">
      <div className="flex justify-between"><dt className="text-stone">Subtotal</dt><dd className="tabular-nums">{money(cart.subtotal)}</dd></div>
      {cart.discount && (
        <div className="flex justify-between text-moss">
          <dt>{cart.discount.code}, {cart.discount.percent}% off <button className="link ml-1 text-sm text-stone" onClick={() => setDiscount(null)}>Remove</button></dt>
          <dd className="tabular-nums">−{money(cart.discount.amount)}</dd>
        </div>
      )}
      <div className="flex justify-between"><dt className="text-stone">Delivery</dt><dd>Free</dd></div>
      <div className="flex items-baseline justify-between border-t border-ink/15 pt-3"><dt>Total</dt><dd className="font-display text-3xl tabular-nums" data-testid="cart-total">{money(cart.total)}</dd></div>
      {cart.savings > 0 && <p className="text-sm text-moss">Includes {money(cart.savings)} off original prices.</p>}
    </dl>
  )
}

/** What's in the trolley. Slides in as a tray lined with the same walnut as the shelves. */
export default function CartPanel() {
  const { cart, cartOpen, setCartOpen, setQuantity, user } = useStore()
  const router = useRouter()
  const root = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const [busy, setBusy] = useState<string | null>(null)
  const close = () => setCartOpen(false)
  useDialog(panel, cartOpen, close)

  useGSAP(() => {
    const quick = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (cartOpen) {
      gsap.set(root.current, { autoAlpha: 1 })
      gsap.to('.tray-shade', { opacity: 1, duration: quick ? 0 : 0.35 })
      gsap.to(panel.current, { x: 0, xPercent: 0, duration: quick ? 0 : 0.6, ease: 'power3.out' })
      if (!quick) gsap.fromTo('.tray-item', { y: 26, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.06, delay: 0.15, ease: 'power2.out' })
    } else {
      gsap.to('.tray-shade', { opacity: 0, duration: quick ? 0 : 0.3 })
      gsap.to(panel.current, { xPercent: 104, duration: quick ? 0 : 0.4, ease: 'power2.in', onComplete: () => { gsap.set(root.current, { autoAlpha: 0 }) } })
    }
  }, { scope: root, dependencies: [cartOpen] })

  const change = async (id: string, quantity: number) => {
    setBusy(id)
    await setQuantity(id, quantity)
    setBusy(null)
  }
  const blocked = cart.items.some(i => i.quantity > i.stock)

  return (
    <div ref={root} className="invisible fixed inset-0 z-50" aria-hidden={!cartOpen} inert={!cartOpen}>
      <div className="tray-shade absolute inset-0 bg-espresso/55 opacity-0" onClick={close} />
      <div ref={panel} role="dialog" aria-modal="true" aria-label="Your trolley" tabIndex={-1} data-testid="cart-panel"
        className="absolute inset-y-0 right-0 flex w-full max-w-[480px] translate-x-full flex-col bg-ivory shadow-2xl outline-none sm:border-l-[10px] sm:border-walnut">
        <div className="flex items-center justify-between px-6 pb-4 pt-6">
          <h2 className="text-3xl">Your trolley</h2>
          <button onClick={close} className="btn btn-quiet btn-small">Close</button>
        </div>
        {cart.items.length === 0 ? (
          <div className="flex flex-1 flex-col items-center justify-center gap-5 px-8 text-center">
            <p className="text-stone">Nothing in here yet. Pick something up from the shelves.</p>
            <button className="btn" onClick={() => { close(); router.push('/collection') }}>See the whole collection</button>
          </div>
        ) : (
          <>
            <ul className="flex-1 overflow-y-auto px-6" data-lenis-prevent>
              {cart.items.map(item => (
                <li key={item.variantId} className="tray-item flex gap-4 border-t border-ink/12 py-5" data-testid="cart-item">
                  <Link href={`/product/${item.slug}`} onClick={close} className="grid h-24 w-24 shrink-0 place-items-center rounded-[3px] bg-plaster p-2">
                    <img src={item.image} alt="" className="max-h-full max-w-full object-contain" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <div className="flex justify-between gap-3">
                      <Link href={`/product/${item.slug}`} onClick={close} className="font-medium leading-snug hover:text-brass">{item.name}</Link>
                      <span className="tabular-nums">{money(item.price * item.quantity)}</span>
                    </div>
                    <p className="text-sm text-stone">{item.variantName}, {money(item.price)} each</p>
                    {item.quantity > item.stock && <p className="mt-1 text-sm text-garnet">{item.stock ? `Only ${item.stock} left. Please lower the quantity.` : 'Sold out. Please remove this piece.'}</p>}
                    <div className="mt-2 flex items-center justify-between">
                      <Stepper value={item.quantity} max={item.stock} label={item.name} disabled={busy === item.variantId} onChange={n => change(item.variantId, n)} />
                      <button className="link py-2 text-sm text-stone" onClick={() => change(item.variantId, 0)} aria-label={`Remove ${item.name}`}>Remove</button>
                    </div>
                  </div>
                </li>
              ))}
            </ul>
            <div className="space-y-4 border-t border-ink/15 bg-plaster/60 px-6 py-5">
              <DiscountForm />
              <Totals />
              <button className="btn w-full" disabled={blocked} onClick={() => { close(); router.push(user ? '/checkout' : '/login?next=/checkout') }}>{user ? 'Go to checkout' : 'Sign in to check out'}</button>
            </div>
          </>
        )}
      </div>
    </div>
  )
}
