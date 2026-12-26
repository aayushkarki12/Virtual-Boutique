'use client'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import { money } from '@/lib/config'
import type { Category, Product } from '@/lib/types'
import { api, useStore } from '../store/StoreProvider'

export default function Products({ products, categories }: { products: Product[]; categories: Category[] }) {
  const router = useRouter()
  const { toast } = useStore()
  const [editing, setEditing] = useState<Product | 'new' | null>(null)
  const [deleting, setDeleting] = useState<string | null>(null)
  const [q, setQ] = useState('')
  if (editing) return <Editor product={editing === 'new' ? null : editing} categories={categories} close={() => setEditing(null)} />
  const shown = products.filter(p => `${p.name} ${p.category.name}`.toLowerCase().includes(q.toLowerCase()))
  const remove = async (p: Product) => {
    try { await api(`/api/admin/products/${p.id}`, 'DELETE'); toast(`${p.name} is deleted.`); router.refresh() } catch (err) { toast((err as Error).message, true) }
    setDeleting(null)
  }
  return (
    <div>
      <div className="mb-6 flex flex-wrap gap-3"><input className="input min-w-52 flex-1" type="search" placeholder="Find a piece" aria-label="Find a piece" value={q} onChange={e => setQ(e.target.value)} /><button className="btn" onClick={() => setEditing('new')}>Add product</button></div>
      <ul>{shown.map(p => (
        <li key={p.id} className="flex flex-wrap items-center gap-4 border-t border-ink/15 py-3" data-testid="admin-product">
          <span className="grid h-16 w-16 place-items-center rounded-[3px] bg-plaster p-1.5"><img src={p.images[0]} alt="" loading="lazy" className="max-h-full max-w-full object-contain" /></span>
          <div className="min-w-44 flex-1"><p className="font-medium">{p.name}</p><p className="text-stone">{p.category.name}{p.featured && ', featured'}{!p.active && ', hidden from the store'}</p></div>
          <span className="w-24 tabular-nums">{money(p.price)}</span><span className={`w-24 ${p.stock ? '' : 'text-garnet'}`}>{p.stock ? `${p.stock} in stock` : 'Sold out'}</span>
          <div className="flex gap-2">{deleting === p.id ? <><button className="btn btn-small" onClick={() => remove(p)}>Delete for good</button><button className="btn btn-small btn-quiet" onClick={() => setDeleting(null)}>Keep it</button></>
            : <><button className="btn btn-small btn-quiet" aria-label={`Edit ${p.name}`} onClick={() => setEditing(p)}>Edit</button><button className="btn btn-small btn-quiet" aria-label={`Delete ${p.name}`} onClick={() => setDeleting(p.id)}>Delete</button></>}</div>
        </li>))}
      </ul>
      {!shown.length && <p className="py-10 text-stone">No pieces match.</p>}
    </div>
  )
}

type Row = { id?: string; name: string; swatch: string | null; image: string | null; stock: string }
const cents = (v: FormDataEntryValue | null) => Math.round(Number(v) * 100)

function Editor({ product, categories, close }: { product: Product | null; categories: Category[]; close: () => void }) {
  const router = useRouter()
  const { toast, refresh } = useStore()
  const [images, setImages] = useState(product?.images ?? [])
  const [rows, setRows] = useState<Row[]>(product?.variants.map(v => ({ id: v.id, name: v.name, swatch: v.swatch, image: v.image, stock: String(v.stock) })) ?? [{ name: 'One size', swatch: null, image: null, stock: '1' }])
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const setRow = (i: number, change: Partial<Row>) => setRows(rows.map((r, n) => (n === i ? { ...r, ...change } : r)))

  async function upload(files: FileList | null) {
    setBusy(true)
    setError(null)
    try {
      for (const file of files ?? []) {
        const data = new FormData()
        data.append('file', file)
        const res = await fetch('/api/admin/images', { method: 'POST', body: data })
        const json = await res.json().catch(() => ({}))
        if (!res.ok) throw new Error(json.error ?? 'The image could not be uploaded.')
        setImages(old => [...old, json.url])
      }
    } catch (err) { setError((err as Error).message) }
    setBusy(false)
  }

  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault()
    const f = new FormData(e.currentTarget)
    setBusy(true)
    setError(null)
    try {
      await api(`/api/admin/products${product ? `/${product.id}` : ''}`, product ? 'PUT' : 'POST', {
        name: f.get('name'), description: f.get('description'), material: f.get('material'), dimensions: f.get('dimensions'), category: f.get('category'),
        price: cents(f.get('price')), compareAt: f.get('compareAt') ? cents(f.get('compareAt')) : null, featured: !!f.get('featured'), active: !!f.get('active'), images,
        variants: rows.map(r => ({ ...r, image: r.image && images.includes(r.image) ? r.image : r.image && product?.variants.some(v => v.image === r.image) ? r.image : null, stock: r.stock === '' ? null : Number(r.stock) }))
      })
      toast('Product saved.')
      refresh()
      router.refresh()
      close()
    } catch (err) { setError((err as Error).message); setBusy(false) }
  }

  return (
    <form onSubmit={submit} className="max-w-4xl" data-testid="product-form">
      <div className="mb-6 flex items-center justify-between gap-4"><h2 className="text-3xl">{product ? product.name : 'New product'}</h2><button type="button" className="btn btn-small btn-quiet" onClick={close}>Back to products</button></div>
      <div className="grid gap-5 sm:grid-cols-2">
        <label className="field"><span>Name</span><input className="input" name="name" defaultValue={product?.name} required maxLength={120} /></label>
        <label className="field"><span>Category</span><select className="input" name="category" defaultValue={product?.category.slug}>{categories.map(c => <option key={c.id} value={c.slug}>{c.name}</option>)}</select></label>
        <label className="field"><span>Price in dollars</span><input className="input" name="price" type="number" step="0.01" min="0.01" defaultValue={product ? product.price / 100 : ''} required /></label>
        <label className="field"><span>Price before a sale (optional)</span><input className="input" name="compareAt" type="number" step="0.01" min="0.01" defaultValue={product?.compareAt ? product.compareAt / 100 : ''} /></label>
        <label className="field"><span>Material</span><input className="input" name="material" defaultValue={product?.material} /></label>
        <label className="field"><span>Size</span><input className="input" name="dimensions" defaultValue={product?.dimensions} /></label>
        <label className="field sm:col-span-2"><span>Description</span><textarea className="input" name="description" rows={4} defaultValue={product?.description} /></label>
      </div>
      <fieldset className="mt-8"><legend className="mb-1 text-2xl">Images</legend><p className="mb-3 text-stone">The first one stands on the shelf. A cut-out PNG or WebP with a transparent background looks best.</p>
        <div className="flex flex-wrap gap-3">
          {images.map((src, i) => <div key={src} className="w-28"><img src={src} alt={`Image ${i + 1}`} className="h-28 w-28 rounded-[3px] bg-plaster object-contain" /><div className="mt-1 flex justify-between text-sm">{i ? <button type="button" className="link min-h-8" onClick={() => setImages([src, ...images.filter(x => x !== src)])}>Make first</button> : <span className="py-1 text-stone">On shelf</span>}<button type="button" className="link min-h-8" aria-label={`Remove image ${i + 1}`} onClick={() => setImages(images.filter(x => x !== src))}>Remove</button></div></div>)}
          {images.length < 8 && <label className="grid h-28 w-28 cursor-pointer place-items-center rounded-[3px] border border-dashed border-ink/40 text-center text-stone focus-within:outline-2 hover:border-ink">{busy ? 'Working' : 'Upload'}<input type="file" accept="image/png,image/jpeg,image/webp" multiple className="sr-only" onChange={e => { upload(e.target.files); e.target.value = '' }} /></label>}
        </div>
      </fieldset>
      <fieldset className="mt-8"><legend className="mb-3 text-2xl">Colours or sizes, and stock</legend>
        <div className="space-y-3">{rows.map((r, i) => (
          <div key={r.id ?? `new${i}`} className="flex flex-wrap items-end gap-3">
            <label className="field min-w-40 flex-1"><span>Name</span><input className="input" value={r.name} required onChange={e => setRow(i, { name: e.target.value })} /></label>
            <label className="field w-24"><span>Stock</span><input className="input" type="number" min="0" step="1" value={r.stock} required onChange={e => setRow(i, { stock: e.target.value })} /></label>
            <label className="field w-40"><span>Its own image</span><select className="input" value={r.image ?? ''} onChange={e => setRow(i, { image: e.target.value || null })}><option value="">Same as first</option>{r.image && !images.includes(r.image) && <option value={r.image}>Current colour image</option>}{images.map((src, n) => <option key={src} value={src}>Image {n + 1}</option>)}</select></label>
            <label className="flex min-h-12 items-center gap-2"><input type="checkbox" className="h-5 w-5 accent-espresso" checked={!!r.swatch} onChange={e => setRow(i, { swatch: e.target.checked ? '#8c6530' : null })} />Colour{r.swatch && <input type="color" className="h-10 w-12" aria-label={`Colour of ${r.name}`} value={r.swatch} onChange={e => setRow(i, { swatch: e.target.value })} />}</label>
            <button type="button" className="btn btn-quiet btn-small mb-0.5" disabled={rows.length === 1} aria-label={`Remove ${r.name || 'option'}`} onClick={() => setRows(rows.filter((_, n) => n !== i))}>Remove</button>
          </div>))}
        </div>
        <button type="button" className="link mt-3 min-h-11" onClick={() => setRows([...rows, { name: '', swatch: null, image: null, stock: '1' }])}>Add another option</button>
      </fieldset>
      <div className="mt-6 flex flex-wrap gap-8">
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="active" className="h-5 w-5 accent-espresso" defaultChecked={product?.active ?? true} />Show in the store</label>
        <label className="flex min-h-11 items-center gap-3"><input type="checkbox" name="featured" className="h-5 w-5 accent-espresso" defaultChecked={product?.featured} />Feature by the entrance</label>
      </div>
      {error && <p role="alert" className="mt-4 text-garnet">{error}</p>}
      <button className="btn mt-6" disabled={busy}>{busy ? 'One moment' : 'Save product'}</button>
    </form>
  )
}
