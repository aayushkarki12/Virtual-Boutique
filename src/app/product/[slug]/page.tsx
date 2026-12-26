import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { cache } from 'react'
import ProductCard from '@/components/product/ProductCard'
import ProductDetail from '@/components/product/ProductDetail'
import { getProduct, relatedProducts } from '@/lib/products'

type Props = { params: Promise<{ slug: string }> }
const load = cache(getProduct)

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const product = await load((await params).slug)
  return product ? { title: product.name, description: product.description, openGraph: { images: [product.images[1] ?? product.images[0]] } } : {}
}

export default async function ProductPage({ params }: Props) {
  const product = await load((await params).slug)
  if (!product) notFound()
  const related = await relatedProducts(product)
  return (
    <div className="shell pb-24 pt-8">
      <nav aria-label="Breadcrumb" className="mb-6 text-stone"><Link href="/collection" className="link">Collection</Link> / <Link href={`/collection?category=${product.category.slug}`} className="link">{product.category.name}</Link></nav>
      <ProductDetail product={product} />
      {related.length > 0 && (
        <section className="mt-24">
          <h2 className="mb-8 text-3xl">Goes well with</h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-4 md:gap-x-6">{related.map(p => <ProductCard key={p.id} product={p} />)}</div>
        </section>
      )}
    </div>
  )
}
