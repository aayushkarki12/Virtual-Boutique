'use client'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useRef, useState } from 'react'
import { useStore } from '../store/StoreProvider'
import { useDialog } from '../store/useDialog'
import BuyBox, { firstVariant } from './BuyBox'

gsap.registerPlugin(useGSAP)
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** The close-up. A piece travels from its shelf into your hands, and back again when you put it down. */
export default function ProductViewer() {
  const { held, putDown } = useStore()
  const pathname = usePathname()
  useEffect(() => putDown(), [pathname, putDown])
  return held ? <Viewer key={held.product.id} /> : null
}

function Viewer() {
  const { held, putDown } = useStore()
  const { product, from, image: pickedImage } = held!
  const root = useRef<HTMLDivElement>(null)
  const panel = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const img = useRef<HTMLImageElement>(null)
  const leaving = useRef(false)
  const [variant, setVariant] = useState(() => firstVariant(product, pickedImage))
  const [photo, setPhoto] = useState<string | null>(null)
  const cutout = variant.image ?? product.images[0]
  const shown = photo ?? cutout

  /** Transform that puts the big image exactly over the piece on its shelf. */
  const onShelf = () => {
    const box = img.current!.getBoundingClientRect()
    if (!from || !box.width) return null
    const scale = Math.min(from.width / box.width, from.height / box.height)
    return { x: from.left + from.width / 2 - (box.left + box.width / 2), y: from.top + from.height / 2 - (box.top + box.height / 2), scale }
  }

  const { contextSafe } = useGSAP((_, contextSafe) => {
    if (calm()) return void gsap.set(['.viewer-shade', panel.current], { opacity: 1 })
    const wide = innerWidth > 900
    // fromTo with fixed end values: the panel always ends up visible, even if this runs twice.
    const start = contextSafe!(() => {
      const shelf = onShelf()
      const begin = shelf ? { ...shelf, opacity: 1 } : { x: 0, y: 40, scale: 0.9, opacity: 0 }
      gsap.timeline()
      .to('.viewer-shade', { opacity: 1, duration: 0.45, ease: 'power1.out' })
      .set(panel.current, { opacity: 1 }, 0)
      .fromTo('.viewer-card', { opacity: 0, x: wide ? 60 : 0, y: wide ? 0 : 60 }, { opacity: 1, x: 0, y: 0, duration: 0.6, ease: 'power3.out' }, 0.25)
      .fromTo('.viewer-card .rise', { y: 16, opacity: 0 }, { y: 0, opacity: 1, duration: 0.5, stagger: 0.06, ease: 'power2.out' }, 0.45)
      // Up off the shelf first, then across and closer: the path curves the way a hand moves.
      .fromTo(img.current, { y: begin.y }, { y: 0, duration: 0.95, ease: 'power3.out' }, 0)
      .fromTo(img.current, { x: begin.x }, { x: 0, duration: 0.95, ease: 'power2.inOut' }, 0)
      .fromTo(img.current, { scale: begin.scale, opacity: begin.opacity }, { scale: 1, opacity: 1, duration: 1.05, ease: 'power2.inOut' }, 0)
      .fromTo(img.current, { rotationY: -22, rotationZ: -3 }, { rotationY: 0, rotationZ: 0, duration: 1.4, ease: 'power3.out' }, 0.1)
    })
    const photoEl = img.current!
    if (photoEl.complete) return void start()
    photoEl.addEventListener('load', start, { once: true })
    photoEl.addEventListener('error', start, { once: true })
    return () => { photoEl.removeEventListener('load', start); photoEl.removeEventListener('error', start) }
  }, { scope: root })

  const close = contextSafe(() => {
    if (leaving.current) return
    leaving.current = true
    if (calm()) return putDown()
    setPhoto(null)
    gsap.set(img.current, { rotationX: 0, rotationY: 0 })
    const shelf = onShelf()
    gsap.timeline({ onComplete: putDown })
      .to('.viewer-card', { opacity: 0, y: 24, duration: 0.25, ease: 'power1.in' })
      .to(img.current, { x: shelf?.x ?? 0, scale: shelf?.scale ?? 0.9, opacity: shelf ? 1 : 0, duration: 0.75, ease: 'power2.inOut' }, 0.05)
      .to(img.current, { y: shelf?.y ?? 40, duration: 0.75, ease: 'power2.in' }, 0.05)
      .to('.viewer-shade', { opacity: 0, duration: 0.5 }, 0.3)
  })
  useDialog(panel, true, close)

  /* Turn the piece in your hands. */
  const tilt = contextSafe((e: React.PointerEvent) => {
    if (calm() || leaving.current || photo) return
    const box = stage.current!.getBoundingClientRect()
    gsap.to(img.current, { rotationY: ((e.clientX - box.left) / box.width - 0.5) * 26, rotationX: (0.5 - (e.clientY - box.top) / box.height) * 14, duration: 0.7, ease: 'power2.out', overwrite: 'auto' })
  })
  const settle = contextSafe(() => { if (!leaving.current) gsap.to(img.current, { rotationX: 0, rotationY: 0, duration: 0.9, ease: 'power3.out', overwrite: 'auto' }) })

  const thumbs = [cutout, ...product.images.slice(1)]
  return (
    <div ref={root} className="fixed inset-0 z-[45]">
      <div className="viewer-shade absolute inset-0 bg-[radial-gradient(circle_at_35%_40%,#5b3c28f2,#1c100af7)] opacity-0" />
      <div ref={panel} role="dialog" aria-modal="true" aria-label={product.name} tabIndex={-1} data-testid="viewer" data-lenis-prevent
        className="absolute inset-0 overflow-y-auto opacity-0 outline-none lg:grid lg:grid-cols-[1.15fr_1fr] lg:overflow-hidden">
        <div ref={stage} onPointerMove={tilt} onPointerLeave={settle} onClick={e => e.target === e.currentTarget && close()} className="relative flex h-[46svh] items-center justify-center p-8 pt-16 [perspective:1100px] lg:h-full lg:p-20">
          <img ref={img} src={shown} alt={`${product.name}, ${variant.name}`} className={`pointer-events-none max-h-full max-w-full object-contain will-change-transform ${photo ? 'rounded-[3px]' : 'drop-shadow-[0_30px_30px_rgb(0_0_0/.45)]'} min-h-0 lg:max-h-[68vh]`} />
          {thumbs.length > 1 && (
            <div className="absolute bottom-3 left-1/2 flex -translate-x-1/2 gap-2 lg:bottom-10">
              {thumbs.map((src, i) => (
                <button key={src} onClick={() => setPhoto(i === 0 ? null : src)} aria-label={`Image ${i + 1} of ${thumbs.length}`} aria-pressed={src === shown}
                  className={`h-14 w-14 overflow-hidden rounded-[3px] border-2 bg-plaster ${src === shown ? 'border-champagne' : 'border-transparent opacity-75 hover:opacity-100'}`}><img src={src} alt="" className="h-full w-full object-contain" /></button>
              ))}
            </div>
          )}
        </div>
        <div className="viewer-card bg-ivory px-6 pb-32 pt-7 lg:flex lg:h-full lg:flex-col lg:justify-center lg:overflow-y-auto lg:px-14 lg:pb-10" data-lenis-prevent>
          <p className="rise text-stone">{product.category.name}</p>
          <h2 className="rise mb-4 mt-1 text-4xl lg:text-5xl">{product.name}</h2>
          <div className="rise"><BuyBox product={product} variant={variant} onVariant={v => { setVariant(v); setPhoto(null) }} image={cutout} imageRef={img} /></div>
          <p className="rise mt-6"><Link href={`/product/${product.slug}`} className="link">Full details and similar pieces</Link></p>
        </div>
        <button onClick={close} data-testid="put-down" className="btn btn-small fixed left-4 top-4 border-ivory/40 bg-espresso/70 lg:left-8 lg:top-8">Put it back</button>
      </div>
    </div>
  )
}
