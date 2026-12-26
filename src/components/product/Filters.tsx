'use client'
import { useRouter, useSearchParams } from 'next/navigation'
import { useEffect, useState, useTransition } from 'react'
import type { Category } from '@/lib/types'

/** Search, sort and filters. Everything lives in the URL, so a view can be shared or bookmarked. */
export default function Filters({ categories, materials, count }: { categories: Category[]; materials: string[]; count: number }) {
  const router = useRouter()
  const params = useSearchParams()
  const [pending, start] = useTransition()
  const [q, setQ] = useState(params.get('q') ?? '')
  const [open, setOpen] = useState(false)
  useEffect(() => setQ(params.get('q') ?? ''), [params])

  const update = (changes: Record<string, string | string[] | null>) => {
    const next = new URLSearchParams(params)
    for (const [key, value] of Object.entries(changes)) {
      next.delete(key)
      for (const v of [value ?? []].flat()) if (v) next.append(key, v)
    }
    start(() => router.push(`/collection?${next}`, { scroll: false }))
  }
  const material = params.getAll('material')
  const active = ['category', 'min', 'max', 'inStock'].filter(k => params.get(k)).length + material.length
  const chip = (on: boolean) => `min-h-11 rounded-[3px] border px-4 ${on ? 'border-espresso bg-espresso text-ivory' : 'border-ink/25 hover:border-ink'}`

  return (
    <div className="mb-10 mt-8" aria-busy={pending}>
      <div className="flex flex-wrap gap-3">
        <form role="search" className="flex min-w-60 flex-1 gap-2" onSubmit={e => { e.preventDefault(); update({ q: q.trim() }) }}>
          <input type="search" className="input" value={q} onChange={e => setQ(e.target.value)} placeholder="Search by name, material or type" aria-label="Search products" />
          <button className="btn">Search</button>
        </form>
        <select className="input w-auto!" value={params.get('sort') ?? 'featured'} onChange={e => update({ sort: e.target.value })} aria-label="Sort by">
          <option value="featured">Featured first</option><option value="newest">Newest first</option><option value="price-asc">Price, low to high</option><option value="price-desc">Price, high to low</option><option value="name">Name</option>
        </select>
        <button className="btn btn-quiet" aria-expanded={open} onClick={() => setOpen(!open)}>Filters{active ? ` (${active})` : ''}</button>
      </div>
      {open && (
        <div className="card mt-3 grid gap-6 p-5 md:grid-cols-[1.4fr_1.4fr_1fr]">
          <fieldset><legend className="mb-2 text-stone">Type</legend><div className="flex flex-wrap gap-2">
            {categories.map(c => <button key={c.slug} className={chip(params.get('category') === c.slug)} aria-pressed={params.get('category') === c.slug} onClick={() => update({ category: params.get('category') === c.slug ? null : c.slug })}>{c.name}</button>)}
          </div></fieldset>
          <fieldset><legend className="mb-2 text-stone">Material</legend><div className="flex flex-wrap gap-2">
            {materials.map(m => <button key={m} className={chip(material.includes(m))} aria-pressed={material.includes(m)} onClick={() => update({ material: material.includes(m) ? material.filter(x => x !== m) : [...material, m] })}>{m}</button>)}
          </div></fieldset>
          <form key={params.toString()} onSubmit={e => { e.preventDefault(); const f = new FormData(e.currentTarget); update({ min: String(f.get('min')), max: String(f.get('max')) }) }}>
            <p className="mb-2 text-stone">Price in dollars</p>
            <div className="flex gap-2">
              <input name="min" type="number" min="0" className="input" placeholder="From" aria-label="Lowest price" defaultValue={params.get('min') ?? ''} />
              <input name="max" type="number" min="0" className="input" placeholder="To" aria-label="Highest price" defaultValue={params.get('max') ?? ''} />
              <button className="btn btn-quiet px-4!">Set</button>
            </div>
            <label className="mt-4 flex min-h-11 items-center gap-3"><input type="checkbox" className="h-5 w-5 accent-espresso" checked={!!params.get('inStock')} onChange={e => update({ inStock: e.target.checked ? '1' : null })} />In stock only</label>
          </form>
        </div>
      )}
      <p className="mt-4 text-stone" role="status">{pending ? 'Looking' : `${count} ${count === 1 ? 'piece' : 'pieces'}`}
        {(active > 0 || params.get('q')) && <button className="link ml-4" onClick={() => update({ q: null, category: null, material: null, min: null, max: null, inStock: null })}>Clear all</button>}
      </p>
    </div>
  )
}
