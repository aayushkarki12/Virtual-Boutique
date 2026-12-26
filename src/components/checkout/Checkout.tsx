'use client'
import { useGSAP } from '@gsap/react'
import { CardCvcElement, CardExpiryElement, CardNumberElement, Elements, useElements, useStripe } from '@stripe/react-stripe-js'
import { loadStripe, type StripeError } from '@stripe/stripe-js'
import gsap from 'gsap'
import { useLenis } from 'lenis/react'
import Link from 'next/link'
import { useEffect, useRef, useState, type ReactNode } from 'react'
import { money } from '@/lib/config'
import type { Order, PaymentMethod, User } from '@/lib/types'
import { DiscountForm, Stepper, Totals } from '../store/CartPanel'
import { api, useStore } from '../store/StoreProvider'
import PaymentCard, { type CardStatus } from './PaymentCard'
import Receipt from './Receipt'

gsap.registerPlugin(useGSAP)
const key = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY
const stripePromise = key ? loadStripe(key) : null

const STEPS = ['Trolley', 'Delivery', 'Payment', 'Review'] as const
/** How long the paid card glows before the receipt starts printing. */
const CELEBRATE_MS = 2400

const stripeStyle = {
  style: {
    base: { fontSize: '16px', color: '#2c1d14', fontFamily: 'ui-monospace, Menlo, Consolas, monospace', '::placeholder': { color: '#a08e7d' } },
    invalid: { color: '#8e2f2c' }
  }
}

export default function Checkout({ user }: { user: User }) {
  return <Elements stripe={stripePromise}><Flow user={user} /></Elements>
}

type FieldState = { complete: boolean; error?: string }
const EMPTY: FieldState = { complete: false }

function Flow({ user }: { user: User }) {
  const { cart, ready, refresh, setQuantity } = useStore()
  const stripe = useStripe()
  const elements = useElements()
  const lenis = useLenis()
  const root = useRef<HTMLDivElement>(null)
  const heading = useRef<HTMLHeadingElement>(null)
  const [step, setStep] = useState(0)
  const [error, setError] = useState<string | null>(null)
  const [form, setForm] = useState({ name: user.name, email: user.email, phone: user.phone, address: user.address, city: user.city, postcode: user.postcode, country: user.country })
  const [method, setMethod] = useState<PaymentMethod>(key ? 'card' : 'cash_on_delivery')
  const [cardName, setCardName] = useState(user.name)
  const [status, setStatus] = useState<CardStatus>(null)
  const [order, setOrder] = useState<Order | null>(null)
  const [printing, setPrinting] = useState(false)

  // The live card, driven by Stripe's own field events.
  const [focused, setFocused] = useState<string | null>(null)
  const [brand, setBrand] = useState('unknown')
  const [tick, setTick] = useState(0)
  const [edits, setEdits] = useState(0)
  const [fields, setFields] = useState({ number: EMPTY, expiry: EMPTY, cvc: EMPTY })
  const [preview, setPreview] = useState<{ last4: string; expiry: string } | null>(null)
  const cardReady = fields.number.complete && fields.expiry.complete && fields.cvc.complete

  // Stripe tells us the last 4 digits and expiry once the card is complete.
  useEffect(() => {
    setPreview(null)
    if (!cardReady || !stripe || !elements) return
    let stale = false
    stripe.createPaymentMethod({ type: 'card', card: elements.getElement(CardNumberElement)! }).then(({ paymentMethod }) => {
      const card = paymentMethod?.card
      if (!stale && card) setPreview({ last4: card.last4, expiry: `${String(card.exp_month).padStart(2, '0')}/${String(card.exp_year).slice(-2)}` })
    })
    return () => { stale = true }
  }, [cardReady, edits, stripe, elements])

  useGSAP(() => {
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches) gsap.from('.step-active', { x: 36, opacity: 0, duration: 0.5, ease: 'power2.out', clearProps: 'all' })
  }, { scope: root, dependencies: [step] })

  // Paid: let the card glow for a moment, then print the receipt.
  useEffect(() => {
    if (!order) return
    lenis?.scrollTo(0, { immediate: true })
    if (order.paymentMethod !== 'card') return setPrinting(true)
    const timer = setTimeout(() => setPrinting(true), CELEBRATE_MS)
    return () => clearTimeout(timer)
  }, [order, lenis])

  const go = (n: number) => {
    setError(null)
    setStep(n)
    lenis?.scrollTo(0, { immediate: true })
    requestAnimationFrame(() => heading.current?.focus({ preventScroll: true }))
  }

  async function confirm() {
    setError(null)
    setStatus('processing')
    try {
      if (method === 'card' && (!stripe || !elements)) throw new Error('The payment form is still loading. Please try again in a moment.')
      const { order: placed, clientSecret } = await api<{ order: Order; clientSecret: string | null }>('/api/orders', 'POST', { ...form, paymentMethod: method, expectedTotal: cart.total })
      let done = placed
      if (clientSecret) {
        const result = await stripe!.confirmCardPayment(clientSecret, { payment_method: { card: elements!.getElement(CardNumberElement)!, billing_details: { name: cardName, email: form.email } } })
        if (result.error) throw new Error(describe(result.error))
        // The server asks Stripe whether the money arrived. Only then is it "paid".
        done = (await api(`/api/orders/${placed.id}/confirm`, 'POST')).order
      }
      setStatus(done.paidAt ? 'paid' : null)
      setOrder(done)
      refresh()
    } catch (err) {
      setStatus(null)
      setError((err as Error).message)
      refresh()
    }
  }

  const card = (
    <PaymentCard brand={brand} name={cardName} last4={order?.card?.last4 ?? preview?.last4} expiry={preview?.expiry} focused={status ? null : focused} typingTick={tick}
      numberComplete={fields.number.complete} cvcComplete={fields.cvc.complete} status={status} />
  )

  if (order && printing) return <div className="shell"><Receipt order={order} animate /></div>
  if (order) {
    return (
      <div className="flex flex-col items-center px-4 py-16 text-center sm:py-24" data-testid="paid">
        <div className="w-full max-w-sm">{card}</div>
        <p className="checkout-paid-enter mt-12 font-display text-4xl" role="status" style={{ animationDelay: '.45s' }}>Paid {money(order.total)}</p>
        <p className="checkout-paid-enter mt-2 text-stone" style={{ animationDelay: '.6s' }}>Printing your receipt</p>
      </div>
    )
  }
  if (!ready) return <div className="shell py-14" aria-label="Loading"><div className="skeleton h-14 w-72" /><div className="skeleton mt-10 h-96" /></div>
  if (!cart.items.length) {
    return <div className="shell flex flex-col items-start gap-6 py-24"><h1 className="page-title">Your trolley is empty</h1><p className="text-stone">Pick something from the shelves and come back to the till.</p><Link href="/" className="btn">Back to the boutique</Link></div>
  }

  const blocked = cart.items.some(i => i.quantity > i.stock)
  const busy = status === 'processing'
  const input = (name: keyof typeof form, label: string, props: React.InputHTMLAttributes<HTMLInputElement> = {}, wide = false) => (
    <label className={`field ${wide ? 'sm:col-span-2' : ''}`}><span>{label}</span><input className="input" name={name} value={form[name]} onChange={e => setForm({ ...form, [name]: e.target.value })} required {...props} /></label>
  )
  const stripeField = (name: 'number' | 'expiry' | 'cvc', label: string, element: ReactNode) => (
    <div>
      <p className="mb-1.5 text-[.9rem] text-stone">{label}</p>
      <div className={`stripe-field ${focused === name ? 'is-focused' : ''} ${fields[name].error ? 'is-invalid' : ''}`}>{element}</div>
      {fields[name].error && <p role="alert" className="mt-1 text-sm text-garnet">{fields[name].error}</p>}
    </div>
  )
  const events = (name: 'number' | 'expiry' | 'cvc') => ({
    onFocus: () => setFocused(name),
    onBlur: () => setFocused(null),
    onChange: (e: { complete: boolean; error?: { message: string }; brand?: string }) => {
      setEdits(n => n + 1)
      setFields(f => ({ ...f, [name]: { complete: e.complete, error: e.error?.message } }))
      if (name === 'number') { setBrand(e.brand ?? 'unknown'); setTick(t => t + 1) }
    }
  })
  const shell = (n: number) => (n === step ? 'step-active' : 'hidden')

  return (
    <div className="shell pb-32 pt-10" ref={root}>
      <h1 ref={heading} tabIndex={-1} className="page-title outline-none">{['Review your trolley', 'Where should it go?', 'How would you like to pay?', 'One last look'][step]}</h1>
      <ol className="mb-10 mt-6 flex flex-wrap gap-x-6 gap-y-2" aria-label="Checkout steps">
        {STEPS.map((label, i) => (
          <li key={label} aria-current={i === step ? 'step' : undefined}>
            <button disabled={i >= step || busy} onClick={() => go(i)} className={`min-h-11 border-b-2 pb-1 ${i === step ? 'border-brass' : i < step ? 'border-ink/30 hover:border-ink' : 'border-transparent text-stone'}`}>{label}</button>
          </li>
        ))}
      </ol>
      <div className="grid gap-10 lg:grid-cols-[1fr_380px] lg:gap-16">
        <div>
          <section className={shell(0)}>
            <ul>
              {cart.items.map(item => (
                <li key={item.variantId} className="flex flex-wrap items-center gap-4 border-t border-ink/15 py-5">
                  <span className="grid h-24 w-24 place-items-center rounded-[3px] bg-plaster p-2"><img src={item.image} alt="" className="max-h-full max-w-full object-contain" /></span>
                  <div className="min-w-40 flex-1"><p className="font-medium">{item.name}</p><p className="text-stone">{item.variantName}, {money(item.price)} each</p>
                    {item.quantity > item.stock && <p className="text-garnet">{item.stock ? `Only ${item.stock} left. Please lower the quantity.` : 'Sold out. Please remove this piece.'}</p>}</div>
                  <Stepper value={item.quantity} max={item.stock} label={item.name} onChange={n => setQuantity(item.variantId, n)} />
                  <button className="link min-h-11 text-stone" onClick={() => setQuantity(item.variantId, 0)} aria-label={`Remove ${item.name}`}>Remove</button>
                </li>
              ))}
            </ul>
            <button className="btn mt-6" disabled={blocked} onClick={() => go(1)}>Continue to delivery</button>
          </section>

          <form className={shell(1)} onSubmit={e => { e.preventDefault(); if (form.phone.replace(/\D/g, '').length < 7) return setError('Enter a valid phone number.'); go(2) }}>
            <div className="grid gap-5 sm:grid-cols-2">
              {input('name', 'Full name', { autoComplete: 'name', minLength: 2 })}{input('email', 'Email', { type: 'email', autoComplete: 'email' })}
              {input('address', 'Street address', { autoComplete: 'street-address', minLength: 4 }, true)}
              {input('city', 'City', { autoComplete: 'address-level2', minLength: 2 })}{input('postcode', 'Postcode (optional)', { autoComplete: 'postal-code', required: false })}
              {input('country', 'Country', { autoComplete: 'country-name', minLength: 2 })}{input('phone', 'Phone', { type: 'tel', autoComplete: 'tel' })}
            </div>
            <button className="btn mt-8">Continue to payment</button>
          </form>

          {/* Stays mounted during review, because Stripe's fields hold the card. */}
          <section className={shell(2)}>
            <fieldset className="grid gap-3 sm:grid-cols-2">
              <legend className="sr-only">Payment method</legend>
              {([['card', 'Card', key ? 'Pay now, securely through Stripe' : 'Not available yet'], ['cash_on_delivery', 'Cash on delivery', 'Pay the courier when it arrives']] as const).map(([value, label, text]) => (
                <label key={value} className={`flex gap-3 rounded-[3px] border p-4 ${method === value ? 'border-espresso bg-plaster/70' : 'border-ink/25'}`}>
                  <input type="radio" name="method" className="mt-1 h-5 w-5 accent-espresso" checked={method === value} disabled={value === 'card' && !key} onChange={() => setMethod(value)} />
                  <span><span className="block font-medium">{label}</span><span className="text-stone">{text}</span></span>
                </label>
              ))}
            </fieldset>
            <div className={method === 'card' ? 'mt-8 grid items-center gap-8 md:grid-cols-2' : 'hidden'}>
              <div>{step === 2 && card}</div>
              <div className="space-y-4">
                <label className="field"><span>Name on card</span><input className="input" value={cardName} autoComplete="cc-name" onFocus={() => setFocused('name')} onBlur={() => setFocused(null)} onChange={e => setCardName(e.target.value)} /></label>
                {stripeField('number', 'Card number', <CardNumberElement options={stripeStyle} {...events('number')} />)}
                <div className="grid grid-cols-2 gap-4">
                  {stripeField('expiry', 'Expiry', <CardExpiryElement options={stripeStyle} {...events('expiry')} />)}
                  {stripeField('cvc', 'Security code', <CardCvcElement options={stripeStyle} {...events('cvc')} />)}
                </div>
                <p className="text-sm text-stone">Your card number goes straight to Stripe and never touches our servers.</p>
              </div>
            </div>
            <button className="btn mt-8" disabled={method === 'card' && (!cardReady || !cardName.trim())} onClick={() => go(3)}>Review your order</button>
          </section>

          <section className={shell(3)}>
            <div className="grid gap-8 md:grid-cols-2">
              <div><h2 className="mb-2 text-2xl">Delivery</h2><p>{form.name}<br />{form.address}<br />{[form.city, form.postcode].filter(Boolean).join(' ')}<br />{form.country}<br />{form.phone}</p><button className="link mt-2 min-h-11 text-stone" disabled={busy} onClick={() => go(1)}>Change delivery</button></div>
              <div><h2 className="mb-2 text-2xl">Payment</h2>
                {method === 'card' ? (step === 3 && card) : <p>Cash on delivery</p>}
                <button className="link mt-3 min-h-11 text-stone" disabled={busy} onClick={() => go(2)}>Change payment</button></div>
            </div>
            <button className="btn mt-8 w-full sm:w-auto sm:min-w-72" disabled={busy || blocked} onClick={confirm} data-testid="confirm">{busy ? 'Confirming, please wait' : method === 'card' ? `Pay ${money(cart.total)}` : `Place order for ${money(cart.total)}`}</button>
          </section>
          {error && <p role="alert" className="mt-5 text-garnet" data-testid="checkout-error">{error}</p>}
        </div>

        <aside className="card h-fit space-y-5 p-6 lg:sticky lg:top-24">
          <h2 className="text-2xl">Summary</h2>
          {step > 0 && <ul className="space-y-3">{cart.items.map(i => <li key={i.variantId} className="flex items-center gap-3"><img src={i.image} alt="" className="h-12 w-12 object-contain" /><span className="min-w-0 flex-1">{i.name}<span className="block text-sm text-stone">{i.variantName}{i.quantity > 1 && `, ${i.quantity} pieces`}</span></span><span className="tabular-nums">{money(i.price * i.quantity)}</span></li>)}</ul>}
          {!busy && <DiscountForm />}
          <Totals />
        </aside>
      </div>
    </div>
  )
}

const describe = (error: StripeError) => error.message ?? 'The payment did not go through. You have not been charged.'
