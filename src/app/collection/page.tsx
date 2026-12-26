import type { Metadata } from 'next'
import Filters from '@/components/product/Filters'
import ProductCard from '@/components/product/ProductCard'
import { listCategories, listMaterials, listProducts } from '@/lib/products'
import type { Section } from '@/lib/types'

export const metadata: Metadata = { title: 'Collection' }

const SECTIONS: Record<Section, string> = { handbags: 'Handbags', jewellery: 'Jewellery', accessories: 'Accessories' }
type Search = Record<string, string | string[] | undefined>
const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v)?.slice(0, 100)
const amount = (v: string | undefined) => { const n = Number(v); return n > 0 && n < 1_000_000 ? n : undefined }

export default async function Collection({ searchParams }: { searchParams: Promise<Search> }) {
  const s = await searchParams
  const q = one(s.q), category = one(s.category), section = one(s.section)
  const [products, categories, materials] = await Promise.all([
    listProducts({ q, category, section, material: [s.material ?? []].flat(), min: amount(one(s.min)), max: amount(one(s.max)), inStock: !!s.inStock, sort: one(s.sort) }),
    listCategories(), listMaterials()
  ])
  const current = categories.find(c => c.slug === category)
  const title = q ? `Results for “${q}”` : current?.name ?? (section && section in SECTIONS ? SECTIONS[section as Section] : 'The whole collection')
  return (
    <div className="shell pb-24 pt-10">
      <h1 className="page-title">{title}</h1>
      {current?.description && !q && <p className="mt-3 text-stone">{current.description}</p>}
      <Filters categories={categories.filter(c => c.productCount && (!section || c.section === section))} materials={materials} count={products.length} />
      {products.length ? (
        <div className="grid grid-cols-2 gap-x-4 gap-y-10 md:grid-cols-3 md:gap-x-6 xl:grid-cols-4">{products.map(p => <ProductCard key={p.id} product={p} />)}</div>
      ) : (
        <p className="card px-6 py-16 text-center text-stone">Nothing matches. Try removing a filter or searching for something broader.</p>
      )}
    </div>
  )
}
