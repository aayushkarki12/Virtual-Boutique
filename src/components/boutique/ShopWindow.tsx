import type { Product, Section } from '@/lib/types'
import ProductCard from '../product/ProductCard'

const SECTIONS: [Section, string][] = [['handbags', 'Handbags'], ['jewellery', 'Jewellery'], ['accessories', 'Watches and sunglasses']]

/** Shown when the browser can't draw 3D: the same departments, as lit alcoves. */
export default function ShopWindow({ products }: { products: Product[] }) {
  return (
    <div className="shell py-12">
      <h1 className="page-title mb-10">Come in, look around</h1>
      {SECTIONS.map(([section, title]) => (
        <section key={section} className="mb-16">
          <h2 className="mb-6 text-3xl">{title}</h2>
          <div className="grid grid-cols-2 gap-x-4 gap-y-8 md:grid-cols-4">{products.filter(p => p.category.section === section).slice(0, 8).map(p => <ProductCard key={p.id} product={p} />)}</div>
        </section>
      ))}
    </div>
  )
}
