'use client'
import { usePathname } from 'next/navigation'
import { useGSAP } from '@gsap/react'
import gsap from 'gsap'
import { useEffect, useRef } from 'react'
import { useStore, type Box } from './StoreProvider'

gsap.registerPlugin(useGSAP)
const calm = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches

/** The shopping trolley parked in the corner. Pieces fly into it and stay visible inside. */
export default function Trolley() {
  const pathname = usePathname()
  const { cart, setCartOpen, onFly, ready } = useStore()
  const root = useRef<HTMLButtonElement>(null)
  const { contextSafe } = useGSAP({ scope: root })

  useEffect(() => onFly(contextSafe((image: string, from: Box) => {
    const basket = root.current?.querySelector('.trolley-basket')?.getBoundingClientRect()
    if (!basket) return
    if (calm()) return
    const img = document.createElement('img')
    img.src = image
    img.alt = ''
    Object.assign(img.style, { position: 'fixed', left: `${from.left}px`, top: `${from.top}px`, width: `${from.width}px`, height: `${from.height}px`, objectFit: 'contain', zIndex: '95', pointerEvents: 'none', filter: 'drop-shadow(0 18px 18px rgb(40 20 5 / .35))' })
    document.body.append(img)
    const dx = basket.left + basket.width / 2 - (from.left + from.width / 2)
    const dy = basket.top + basket.height / 2 - (from.top + from.height / 2)
    const scale = Math.min(0.5, (basket.width * 0.55) / from.width)
    // Lift, arc across, drop in from above; then the trolley takes the weight.
    gsap.timeline({ onComplete: () => img.remove() })
      .to(img, { y: -36, scale: 0.92, duration: 0.24, ease: 'power2.out' })
      .to(img, { x: dx, duration: 0.72, ease: 'power1.inOut' }, 0.18)
      .to(img, { y: dy - 90, scale: scale * 1.15, rotation: 10, duration: 0.5, ease: 'power2.inOut' }, 0.18)
      .to(img, { y: dy, scale, rotation: -4, duration: 0.24, ease: 'power2.in' }, 0.68)
      .to(img, { autoAlpha: 0, duration: 0.12 }, 0.9)
      .to('.trolley-body', { y: 5, rotation: -2, transformOrigin: '50% 100%', duration: 0.1, ease: 'power2.out' }, 0.9)
      .to('.trolley-body', { y: 0, rotation: 0, duration: 0.7, ease: 'elastic.out(1.1, .4)' })
      .to(root.current, { x: 7, duration: 0.16, ease: 'power2.out' }, 0.9)
      .to(root.current, { x: 0, duration: 0.8, ease: 'power3.out' }, 1.06)
      .to('.trolley-wheel', { rotation: '+=80', transformOrigin: '50% 50%', duration: 0.16 }, 0.9)
      .to('.trolley-wheel', { rotation: '-=80', duration: 0.8, ease: 'power3.out' }, 1.06)
  })), [onFly, contextSafe])

  const nudge = contextSafe(() => {
    if (calm()) return
    gsap.fromTo('.trolley-wheel', { rotation: 0 }, { rotation: 180, transformOrigin: '50% 50%', duration: 0.6, ease: 'power2.out' })
  })

  const shown = cart.items.slice(-4)
  // Out of the way where it would cover totals or tables.
  if (/^\/(checkout|admin)/.test(pathname)) return null
  return (
    <button
      ref={root}
      onClick={() => setCartOpen(true)}
      onPointerEnter={nudge}
      aria-label={`Open your trolley, ${cart.count} ${cart.count === 1 ? 'piece' : 'pieces'}`}
      data-testid="trolley"
      className="trolley fixed bottom-4 right-4 z-[46] w-[76px] sm:bottom-6 sm:right-7 sm:w-[150px]"
    >
      <svg viewBox="0 0 150 140" className="block w-full overflow-visible">
        <defs>
          <linearGradient id="brass" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#f0d9a8" /><stop offset=".45" stopColor="#b48a4a" /><stop offset="1" stopColor="#7c5627" /></linearGradient>
          <linearGradient id="lining" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#4c3020" /><stop offset="1" stopColor="#2a1910" /></linearGradient>
        </defs>
        <ellipse cx="76" cy="132" rx="56" ry="5" fill="#2a1508" opacity=".28" />
        <g className="trolley-body">
          {/* back of the basket */}
          <path d="M30 38 L138 38 L126 90 L42 90 Z" fill="url(#lining)" opacity=".94" />
          <g className="trolley-goods">
            {shown.map((item, i) => (
              <image key={item.variantId} href={item.image} x={36 + i * (shown.length > 2 ? 19 : 32)} y={i % 2 ? 18 : 10} width="44" height="58" preserveAspectRatio="xMidYMax meet" transform={`rotate(${[-7, 5, -3, 8][i]} ${58 + i * 19} 60)`} />
            ))}
          </g>
          {/* front wires, over the goods */}
          <g className="trolley-basket" fill="none" stroke="url(#brass)" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round">
            <path d="M28 46 L140 46 L127 92 L41 92 Z" fill="#c9a25f" fillOpacity=".1" strokeWidth="3.4" />
            <path d="M32 57.500 L136.500 57.500 M35 69 L133.500 69 M38 80.500 L130 80.500" strokeWidth="1.700" />
            {[0, 1, 2, 3, 4, 5, 6].map(i => <path key={i} d={`M${42 + i * 14} 46 L${51.500 + i * 10.900} 92`} strokeWidth="1.700" />)}
          </g>
          {/* handle and chassis */}
          <g fill="none" stroke="url(#brass)" strokeWidth="3.600" strokeLinecap="round" strokeLinejoin="round">
            <path d="M28 46 L20 24 L6 24" />
            <path d="M41 92 L36 110 L128 110" />
            <path d="M124 92 L128 110" />
          </g>
          <path d="M4 24 L18 24" stroke="#4a2c1a" strokeWidth="7" strokeLinecap="round" />
        </g>
        {[48, 118].map(x => (
          <g key={x} className="trolley-wheel">
            <circle cx={x} cy="122" r="9" fill="#2a1a10" /><circle cx={x} cy="122" r="4.500" fill="url(#brass)" />
            <path d={`M${x} 114 V130 M${x - 8} 122 H${x + 8}`} stroke="#8a6535" strokeWidth="1.300" />
          </g>
        ))}
      </svg>
      {ready && cart.count > 0 && (
        <span key={cart.count} data-testid="trolley-count" className="trolley-count absolute -top-1 right-0 grid h-7 min-w-7 place-items-center rounded-full bg-garnet px-1.5 text-sm font-semibold text-white shadow-md">{cart.count}</span>
      )}
    </button>
  )
}
