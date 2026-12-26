'use client'
import { useGSAP } from '@gsap/react'
import { useProgress } from '@react-three/drei'
import { Canvas } from '@react-three/fiber'
import { NeutralToneMapping } from 'three'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { useLenis } from 'lenis/react'
import Link from 'next/link'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { SITE_NAME, shortMoney } from '@/lib/config'
import type { Product } from '@/lib/types'
import { useStore } from '../store/StoreProvider'
import { planStore, STOPS, type Piece, type StopId } from './layout'
import Scene, { type Rig } from './Scene'
import ShopWindow from './ShopWindow'
import { loadFonts } from './textures'
import { planWalk } from './walk'

gsap.registerPlugin(useGSAP, ScrollTrigger)

const COPY: Record<Exclude<StopId, 'entrance'>, { title: string; text: string; href: string }> = {
  featured: { title: 'Featured this season', text: 'Three pieces we keep going back to.', href: '/collection?sort=featured' },
  handbags: { title: 'The handbag wall', text: 'Totes, satchels, shoulder bags and weekenders. Pick one up to look closer.', href: '/collection?section=handbags' },
  jewellery: { title: 'The jewellery cases', text: 'Necklaces, earrings, rings and bracelets, each in its own cabinet.', href: '/collection?section=jewellery' },
  accessories: { title: 'Watches and sunglasses', text: 'The finishing pieces, at the back of the store.', href: '/collection?section=accessories' }
}

const hasWebGL = () => {
  try {
    const c = document.createElement('canvas')
    return !!(c.getContext('webgl2') || c.getContext('webgl'))
  } catch { return false }
}

export default function Boutique({ products }: { products: Product[] }) {
  const { pickUp, held } = useStore()
  const lenis = useLenis()
  const plan = useMemo(() => planStore(products), [products])
  const track = useRef<HTMLDivElement>(null)
  const stage = useRef<HTMLDivElement>(null)
  const rig = useRef<Rig>({ x: 0, y: 1.68, z: 13.6, yaw: 0, pitch: 0, door: 0, dolly: 1.6, px: 0, py: 0 })
  const invalidate = useRef<() => void>(() => {})
  const labels = useRef<Record<string, number>>({})
  const [mode, setMode] = useState<'checking' | '3d' | 'flat'>('checking')
  const [size, setSize] = useState<{ w: number; h: number } | null>(null)
  const [stop, setStop] = useState<StopId>('entrance')
  const [heldKey, setHeldKey] = useState<string | null>(null)
  const [visible, setVisible] = useState(true)
  const { active, progress } = useProgress()
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    if (!hasWebGL()) return setMode('flat')
    loadFonts().then(() => setMode('3d'))
  }, [])
  useEffect(() => {
    if (mode === '3d' && !active && progress === 100) setLoaded(true)
  }, [mode, active, progress])
  useEffect(() => { if (!held) setHeldKey(null) }, [held])

  useEffect(() => {
    const el = stage.current
    if (!el) return
    const sizes = new ResizeObserver(([entry]) => {
      const { width: w, height: h } = entry.contentRect
      // Phones change height as their toolbar hides; only react to real changes.
      setSize(old => (old && old.w === w && Math.abs(old.h - h) < 120 ? old : { w, h }))
    })
    const seen = new IntersectionObserver(([entry]) => setVisible(entry.isIntersecting))
    sizes.observe(el)
    seen.observe(el)
    return () => { sizes.disconnect(); seen.disconnect() }
  }, [mode])

  const aspect = size ? size.w / size.h : 1.6
  const portrait = aspect < 0.9
  const fov = portrait ? 52 : 42

  /* The walk through the store. Scrolling moves along the path; GSAP smooths the last half second. */
  useGSAP(() => {
    if (mode !== '3d' || !size) return
    const walk = planWalk(plan, aspect, fov)
    const at = { t: 0 }
    const place = () => { walk.pose(at.t, rig.current); invalidate.current() }
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    labels.current = walk.labels
    // About one screen of scrolling per beat.
    track.current!.style.height = `${Math.round(walk.length * 88)}svh`
    gsap.timeline({
      onUpdate: place,
      scrollTrigger: {
        trigger: track.current, start: 'top top+=64', end: 'bottom bottom', scrub: calm ? true : 0.55,
        onUpdate: self => {
          const t = self.progress * walk.length
          setStop([...STOPS].reverse().find(s => t >= walk.labels[s.id] - 0.6)?.id ?? 'entrance')
        }
      }
    }).to(at, { t: walk.length, duration: walk.length, ease: 'none' })
    ScrollTrigger.refresh()
    place()
  }, { dependencies: [mode, size, plan], revertOnUpdate: true })

  /* On arrival: a slow step towards the shopfront as the curtain lifts. */
  useGSAP(() => {
    if (!loaded) return
    const calm = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    gsap.to(rig.current, { dolly: 0, duration: calm ? 0 : 2.6, ease: 'power3.out', onUpdate: () => invalidate.current() })
  }, { dependencies: [loaded] })

  /* Pointer lean, on devices with a mouse. */
  useGSAP(() => {
    const mm = gsap.matchMedia()
    mm.add('(hover: hover) and (prefers-reduced-motion: no-preference)', () => {
      const onUpdate = () => invalidate.current()
      const x = gsap.quickTo(rig.current, 'px', { duration: 0.9, ease: 'power3', onUpdate })
      const y = gsap.quickTo(rig.current, 'py', { duration: 0.9, ease: 'power3', onUpdate })
      const move = (e: PointerEvent) => { x((e.clientX / innerWidth) * 2 - 1); y((e.clientY / innerHeight) * 2 - 1) }
      const el = stage.current
      el?.addEventListener('pointermove', move)
      return () => el?.removeEventListener('pointermove', move)
    })
  }, { dependencies: [mode] })

  /* Copy changes as you reach each section. */
  useGSAP(() => {
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    gsap.from('.stop-copy > *', { y: 22, autoAlpha: 0, duration: 0.9, stagger: 0.09, ease: 'power3.out' })
  }, { scope: stage, dependencies: [stop] })

  const go = useCallback((id: StopId) => {
    const st = ScrollTrigger.getAll().find(t => t.trigger === track.current)
    if (!st?.animation) return
    const length = st.animation.duration()
    const target = st.start + ((labels.current[id] + (id === 'entrance' ? 0 : 0.02)) / length) * (st.end - st.start)
    // Further away takes longer, so the walk never turns into a rush.
    const beats = (Math.abs(target - window.scrollY) / (st.end - st.start)) * length
    if (lenis) lenis.scrollTo(target, { duration: Math.min(4.6, 1.3 + beats * 0.42), easing: t => -(Math.cos(Math.PI * t) - 1) / 2 })
    else window.scrollTo(0, target)
  }, [lenis])

  const pick = useCallback((piece: Piece, box: { left: number; top: number; width: number; height: number }) => {
    setHeldKey(piece.key)
    pickUp(piece.product, box, piece.image)
  }, [pickUp])

  if (mode === 'flat') return <ShopWindow products={products} />

  const copy = stop === 'entrance' ? null : COPY[stop]
  return (
    <div ref={track} className="relative" style={{ height: '760svh' }} data-testid="boutique" data-stop={stop} data-ready={loaded}>
      <div ref={stage} className="sticky top-16 h-[calc(100svh-4rem)] overflow-hidden bg-espresso">
        {mode === '3d' && (
          <Canvas
            frameloop={visible ? 'demand' : 'never'} shadows={portrait ? false : 'percentage'} dpr={[1, portrait ? 1.6 : 1.75]} camera={{ fov, near: 0.1, far: 45, position: [0, 1.68, 15.2] }}
            gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: NeutralToneMapping, toneMappingExposure: 1.08 }} style={{ touchAction: 'pan-y' }} aria-hidden="true"
            onCreated={state => { invalidate.current = () => state.invalidate(); state.gl.domElement.style.touchAction = 'pan-y' }}
          >
            <Scene plan={plan} rig={rig} fov={fov} reflective={!portrait} pick={pick} heldKey={heldKey} />
          </Canvas>
        )}

        <div className={`absolute inset-0 grid place-items-center bg-espresso text-plaster transition-opacity duration-700 ${loaded ? 'pointer-events-none opacity-0' : ''}`} aria-hidden={loaded}>
          <div className="w-56 text-center">
            <p className="font-display text-3xl">Opening the doors</p>
            <div className="mt-5 h-px bg-plaster/25"><div className="h-px origin-left bg-champagne transition-transform duration-300" style={{ transform: `scaleX(${progress / 100})` }} /></div>
          </div>
        </div>

        <div className={`pointer-events-none absolute inset-x-0 bottom-0 bg-linear-to-t from-espresso/90 to-transparent transition-[height] duration-700 ${copy ? 'h-52' : 'h-3/5'}`} />
        <div className="pointer-events-none absolute inset-x-0 bottom-0 px-5 pb-[4.6rem] text-ivory sm:px-13 sm:pb-20">
          {copy ? (
            <div key={stop} className="stop-copy flex flex-wrap items-baseline gap-x-5 pr-24 sm:pr-48">
              <h2 className="text-2xl sm:text-4xl">{copy.title}</h2>
              <p className="hidden text-ivory/85 lg:block">{copy.text}</p>
              <Link href={copy.href} className="link pointer-events-auto py-1">See all</Link>
            </div>
          ) : (
            <div key="entrance" className="stop-copy max-w-xl">
              <h1 className="text-5xl sm:text-7xl">Come in, look around</h1>
              <p className="mt-3 max-w-md text-ivory/85">{SITE_NAME} is a boutique you walk through. Scroll to move, and tap anything to pick it up.</p>
              <button onClick={() => go('featured')} className="btn pointer-events-auto mt-5 border-champagne bg-champagne text-espresso hover:border-ivory! hover:bg-ivory!">Step inside</button>
            </div>
          )}
        </div>

        <nav aria-label="Boutique sections" className="absolute bottom-0 left-0 right-[6.75rem] flex overflow-x-auto px-3 pb-4 text-ivory [scrollbar-width:none] sm:right-48 sm:px-8 sm:pb-6">
          {STOPS.map(s => (
            <button key={s.id} onClick={() => go(s.id)} aria-current={stop === s.id ? 'location' : undefined}
              className={`min-h-11 shrink-0 border-t px-3 text-sm transition-colors sm:px-5 sm:text-base ${stop === s.id ? 'border-champagne text-champagne' : 'border-ivory/30 text-ivory/80 hover:text-ivory'}`}>
              {s.label}
            </button>
          ))}
        </nav>

        {/* The same pieces for keyboards and screen readers: each button appears when focused. */}
        <ul className="contents" aria-label="Pieces on display">
          {[...plan.wall, ...plan.cabinets.flatMap(c => c.pieces), ...plan.niches].filter((p, i, all) => all.findIndex(o => o.product.id === p.product.id) === i).map(({ product }) => (
            <li key={product.id} className="contents">
              <button className="btn sr-only focus:not-sr-only focus:absolute focus:left-6 focus:top-6" onFocus={() => go(product.category.section)} onClick={() => pickUp(product, null)}>
                Pick up {product.name}, {shortMoney(product.price)}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
