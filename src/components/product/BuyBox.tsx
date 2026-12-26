'use client'
import { useState, type RefObject } from 'react'
import { money } from '@/lib/config'
import type { Product, Variant } from '@/lib/types'
import { Stepper } from '../store/CartPanel'
import { useStore } from '../store/StoreProvider'
import WishButton from './WishButton'

export const firstVariant = (product: Product, image?: string) =>
  product.variants.find(v => image && v.image === image) ?? product.variants.find(v => v.stock > 0) ?? product.variants[0]

type Props = { product: Product; variant: Variant; onVariant: (v: Variant) => void; image: string; imageRef: RefObject<HTMLElement | null>; onAdded?: () => void }

/** Price, options, stock, quantity and add to cart. Used in the close-up and on the product page. */
export default function BuyBox({ product, variant, onVariant, image, imageRef, onAdded }: Props) {
  const { add } = useStore()
  const [quantity, setQuantity] = useState(1)
  const [busy, setBusy] = useState(false)
  const many = product.variants.length > 1
  const colours = product.variants.some(v => v.swatch)
  const count = Math.min(quantity, Math.max(1, variant.stock))

  return (
    <div className="space-y-5">
      <p className="text-2xl">
        {product.compareAt && <s className="mr-3 text-stone">{money(product.compareAt)}</s>}
        <span className={product.compareAt ? 'text-garnet' : ''}>{money(product.price)}</span>
      </p>
      <p className="max-w-prose leading-relaxed text-stone">{product.description}</p>
      {many && (
        <fieldset>
          <legend className="mb-2 text-sm text-stone">{colours ? 'Colour' : 'Size'}: <span className="text-ink">{variant.name}</span></legend>
          <div className="flex flex-wrap gap-2">
            {product.variants.map(v => (
              <button key={v.id} type="button" onClick={() => { onVariant(v); setQuantity(1) }} aria-pressed={v.id === variant.id}
                className={`flex min-h-11 items-center gap-2 rounded-[3px] border px-3 ${v.id === variant.id ? 'border-espresso bg-plaster' : 'border-ink/25 hover:border-ink'} ${v.stock ? '' : 'text-stone line-through'}`}>
                {v.swatch && <span className="h-5 w-5 rounded-full border border-ink/20" style={{ background: v.swatch }} />}{v.name}
              </button>
            ))}
          </div>
        </fieldset>
      )}
      <p className={variant.stock === 0 ? 'text-garnet' : 'text-moss'} data-testid="stock">
        {variant.stock === 0 ? `${many ? variant.name : 'This piece'} is sold out` : variant.stock <= 3 ? `Only ${variant.stock} left` : 'In stock, ready to send'}
      </p>
      <div className="flex flex-wrap items-center gap-3">
        <Stepper value={count} max={variant.stock} onChange={setQuantity} label={product.name} disabled={!variant.stock} />
        <button className="btn min-w-44 flex-1" disabled={!variant.stock || busy} data-testid="add-to-cart"
          onClick={async () => { setBusy(true); const ok = await add(variant.id, count, image, imageRef.current); setBusy(false); if (ok) { setQuantity(1); onAdded?.() } }}>
          {variant.stock ? (busy ? 'Adding' : 'Add to cart') : 'Sold out'}
        </button>
        <WishButton productId={product.id} name={product.name} labelled />
      </div>
      {(product.material || product.dimensions) && (
        <dl className="grid grid-cols-[7rem_1fr] gap-y-2 border-t border-ink/15 pt-4">
          {product.material && <><dt className="text-stone">Material</dt><dd>{product.material}</dd></>}
          {product.dimensions && <><dt className="text-stone">Size</dt><dd>{product.dimensions}</dd></>}
          <dt className="text-stone">Delivery</dt><dd>Free</dd>
        </dl>
      )}
    </div>
  )
}
