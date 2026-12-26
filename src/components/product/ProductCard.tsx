import Link from 'next/link'
import { money } from '@/lib/config'
import type { Product } from '@/lib/types'
import WishButton from './WishButton'

export default function ProductCard({ product }: { product: Product }) {
  const hanging = product.category.slug === 'necklaces'
  const note = product.stock === 0 ? 'Sold out' : product.stock <= 2 ? `Only ${product.stock} left` : null
  return (
    <article className="relative" data-testid="product-card">
      <Link href={`/product/${product.slug}`} className="block">
        <div className={`alcove ${hanging ? 'hanging' : ''}`}><img src={product.images[0]} alt="" loading="lazy" className={product.stock ? '' : 'opacity-50'} /></div>
        <h3 className="mt-4 text-xl">{product.name}</h3>
        <p className="mt-1">{product.compareAt && <s className="mr-2 text-stone">{money(product.compareAt)}</s>}<span className={product.compareAt ? 'text-garnet' : ''}>{money(product.price)}</span></p>
        {note && <p className="text-sm text-stone">{note}</p>}
      </Link>
      <div className="absolute right-2 top-2"><WishButton productId={product.id} name={product.name} /></div>
    </article>
  )
}
