'use client'
import gsap from 'gsap'
import { ScrollTrigger } from 'gsap/ScrollTrigger'
import { ReactLenis, useLenis } from 'lenis/react'
import { usePathname } from 'next/navigation'
import { useEffect } from 'react'
import { useStore } from './StoreProvider'

gsap.registerPlugin(ScrollTrigger)

/** Lenis drives the page scroll; ScrollTrigger follows it. Paused while a panel is open. */
export default function SmoothScroll() {
  const { cartOpen, held } = useStore()
  const lenis = useLenis(ScrollTrigger.update)
  const pathname = usePathname()
  const blocked = cartOpen || !!held
  useEffect(() => {
    if (!lenis) return
    if (blocked) lenis.stop()
    else lenis.start()
  }, [lenis, blocked])
  useEffect(() => lenis?.reset(), [lenis, pathname])
  return <ReactLenis root options={{ autoRaf: true, stopInertiaOnNavigate: true, allowNestedScroll: true, anchors: true }} />
}
