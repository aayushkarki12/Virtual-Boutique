'use client'
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import type { Cart, Product, User } from '@/lib/types'

export type Box = { left: number; top: number; width: number; height: number }
type Toast = { id: number; text: string; error?: boolean }

type Store = {
  ready: boolean
  user: User | null
  cart: Cart
  wishlist: string[]
  cartOpen: boolean
  setCartOpen: (open: boolean) => void
  /** The product being held, and where on screen it was picked up from. */
  held: { product: Product; from: Box | null; image?: string } | null
  pickUp: (product: Product, from: Box | null, image?: string) => void
  putDown: () => void
  refresh: () => Promise<void>
  add: (variantId: string, quantity: number, image: string, from: Element | null) => Promise<boolean>
  setQuantity: (variantId: string, quantity: number) => Promise<void>
  setDiscount: (code: string | null) => Promise<string | null>
  toggleWish: (productId: string) => Promise<void>
  toast: (text: string, error?: boolean) => void
  toasts: Toast[]
  onFly: (fn: (image: string, from: Box) => void) => () => void
}

const EMPTY: Cart = { items: [], count: 0, subtotal: 0, savings: 0, discount: null, total: 0 }
const Context = createContext<Store | null>(null)

/** Calls the API and throws an Error with a message that can be shown to the customer. */
export async function api<T = any>(url: string, method = 'GET', data?: unknown): Promise<T> {
  let res: Response
  try {
    res = await fetch(url, { method, headers: data ? { 'Content-Type': 'application/json' } : undefined, body: data ? JSON.stringify(data) : undefined })
  } catch {
    throw new Error('You seem to be offline. Please check your connection.')
  }
  const json = await res.json().catch(() => ({}))
  if (!res.ok) throw new Error(json.error ?? 'Something went wrong. Please try again.')
  return json
}

export function StoreProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false)
  const [user, setUser] = useState<User | null>(null)
  const [cart, setCart] = useState<Cart>(EMPTY)
  const [wishlist, setWishlist] = useState<string[]>([])
  const [cartOpen, setCartOpen] = useState(false)
  const [held, setHeld] = useState<Store['held']>(null)
  const [toasts, setToasts] = useState<Toast[]>([])
  const flyers = useRef(new Set<(image: string, from: Box) => void>())

  const toast = useCallback((text: string, error = false) => {
    const id = Date.now() + Math.random()
    setToasts(list => [...list.slice(-2), { id, text, error }])
    setTimeout(() => setToasts(list => list.filter(t => t.id !== id)), error ? 5000 : 3200)
  }, [])

  const refresh = useCallback(async () => {
    try {
      const me = await api('/api/me')
      setUser(me.user)
      setCart(me.cart)
      setWishlist(me.wishlist)
    } catch { /* keep what we have; the next action reports the problem */ }
    setReady(true)
  }, [])

  // Load on arrival, and again when the shopper returns to this tab.
  useEffect(() => {
    refresh()
    const onVisible = () => document.visibilityState === 'visible' && refresh()
    document.addEventListener('visibilitychange', onVisible)
    return () => document.removeEventListener('visibilitychange', onVisible)
  }, [refresh])

  const add = useCallback<Store['add']>(async (variantId, quantity, image, from) => {
    const box = from?.getBoundingClientRect()
    try {
      const { cart } = await api('/api/cart', 'POST', { variantId, quantity })
      setCart(cart)
      if (box) flyers.current.forEach(fly => fly(image, box))
      return true
    } catch (err) {
      toast((err as Error).message, true)
      return false
    }
  }, [toast])

  const setQuantity = useCallback<Store['setQuantity']>(async (variantId, quantity) => {
    try {
      setCart((await api('/api/cart', 'PATCH', { variantId, quantity })).cart)
    } catch (err) {
      toast((err as Error).message, true)
    }
  }, [toast])

  const setDiscount = useCallback<Store['setDiscount']>(async code => {
    try {
      setCart((await api('/api/cart/discount', 'PUT', { code })).cart)
      return null
    } catch (err) {
      return (err as Error).message
    }
  }, [])

  const toggleWish = useCallback<Store['toggleWish']>(async productId => {
    if (!user) return toast('Sign in to keep a wishlist.')
    const saved = !wishlist.includes(productId)
    setWishlist(list => (saved ? [...list, productId] : list.filter(id => id !== productId)))
    try {
      await api('/api/wishlist', 'PUT', { productId, saved })
    } catch (err) {
      setWishlist(list => (saved ? list.filter(id => id !== productId) : [...list, productId]))
      toast((err as Error).message, true)
    }
  }, [user, wishlist, toast])

  const pickUp = useCallback<Store['pickUp']>((product, from, image) => setHeld({ product, from, image }), [])
  const putDown = useCallback(() => setHeld(null), [])
  const onFly = useCallback<Store['onFly']>(fn => {
    flyers.current.add(fn)
    return () => void flyers.current.delete(fn)
  }, [])

  const value = useMemo<Store>(() => ({
    ready, user, cart, wishlist, cartOpen, setCartOpen, held, pickUp, putDown, refresh, add, setQuantity, setDiscount, toggleWish, toast, toasts, onFly
  }), [ready, user, cart, wishlist, cartOpen, held, pickUp, putDown, refresh, add, setQuantity, setDiscount, toggleWish, toast, toasts, onFly])

  return <Context.Provider value={value}>{children}</Context.Provider>
}

export function useStore() {
  const store = useContext(Context)
  if (!store) throw new Error('useStore must be used inside StoreProvider')
  return store
}
