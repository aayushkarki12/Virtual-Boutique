'use client'
import { useRef, useState } from 'react'
import type { Product } from '@/lib/types'
import BuyBox, { firstVariant } from './BuyBox'

export default function ProductDetail({ product }: { product: Product }) {
  const [variant, setVariant] = useState(() => firstVariant(product))
  const [photo, setPhoto] = useState<string | null>(null)
  const img = useRef<HTMLImageElement>(null)
  const cutout = variant.image ?? product.images[0]
  const images = [cutout, ...product.images.slice(1)]
  const shown = photo ?? cutout
  return (
    <div className="grid gap-10 lg:grid-cols-[1.2fr_1fr] lg:gap-16">
      <div className="lg:sticky lg:top-24 lg:self-start">
        {photo
          ? <img ref={img} src={photo} alt={`${product.name}, photographed`} className="max-h-[75svh] w-full rounded-[3px] object-cover" />
          : <div className={`alcove max-h-[75svh] w-full ${product.category.slug === 'necklaces' ? 'hanging' : ''}`}><img ref={img} src={cutout} alt={`${product.name}, ${variant.name}`} /></div>}
        {images.length > 1 && (
          <div className="mt-3 flex gap-2">
            {images.map((src, i) => <button key={src} onClick={() => setPhoto(i ? src : null)} aria-label={`Image ${i + 1} of ${images.length}`} aria-pressed={src === shown} className={`h-20 w-20 overflow-hidden rounded-[3px] border-2 bg-plaster ${src === shown ? 'border-brass' : 'border-transparent'}`}><img src={src} alt="" className="h-full w-full object-contain" /></button>)}
          </div>
        )}
      </div>
      <div><h1 className="mb-4 text-4xl sm:text-5xl">{product.name}</h1><BuyBox product={product} variant={variant} onVariant={v => { setVariant(v); setPhoto(null) }} image={cutout} imageRef={img} /></div>
    </div>
  )
}
