'use client'
import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { Category } from '@/lib/types'
import { api, useStore } from '../store/StoreProvider'

export default function Categories({ categories }: { categories: Category[] }) {
  const router = useRouter()
  const { toast } = useStore()
  const [editing, setEditing] = useState<Category | 'new' | null>(null)
  const run = async (work: Promise<unknown>, done: string) => {
    try { await work; toast(done); setEditing(null); router.refresh() } catch (err) { toast((err as Error).message, true) }
  }
  const form = (c?: Category) => (
    <form className="card my-4 grid gap-4 p-5 sm:grid-cols-2" onSubmit={e => { e.preventDefault(); run(api(`/api/admin/categories${c ? `/${c.id}` : ''}`, c ? 'PUT' : 'POST', Object.fromEntries(new FormData(e.currentTarget))), 'Category saved.') }}>
      <label className="field"><span>Name</span><input className="input" name="name" defaultValue={c?.name} required autoFocus /></label>
      <label className="field"><span>Department</span><select className="input" name="section" defaultValue={c?.section ?? 'handbags'}><option value="handbags">Handbags (shelves)</option><option value="jewellery">Jewellery (glass cases)</option><option value="accessories">Accessories (back wall)</option></select></label>
      <label className="field sm:col-span-2"><span>Description</span><input className="input" name="description" defaultValue={c?.description} /></label>
      <div className="flex gap-3"><button className="btn btn-small">Save category</button><button type="button" className="btn btn-small btn-quiet" onClick={() => setEditing(null)}>Close</button></div>
    </form>
  )
  return (
    <div>
      <button className="btn mb-4" onClick={() => setEditing('new')}>Add category</button>
      {editing === 'new' && form()}
      <ul>{categories.map(c => (
        <li key={c.id} className="border-t border-ink/15 py-4">
          {editing !== 'new' && editing?.id === c.id ? form(c) : (
            <div className="flex flex-wrap items-center gap-4"><div className="min-w-48 flex-1"><p className="font-medium">{c.name}</p><p className="text-stone">{c.section[0].toUpperCase() + c.section.slice(1)}, {c.productCount} {c.productCount === 1 ? 'piece' : 'pieces'}</p></div>
              <button className="btn btn-small btn-quiet" onClick={() => setEditing(c)} aria-label={`Edit ${c.name}`}>Edit</button>
              <button className="btn btn-small btn-quiet" onClick={() => run(api(`/api/admin/categories/${c.id}`, 'DELETE'), 'Category deleted.')} disabled={c.productCount > 0} title={c.productCount ? 'Move its pieces first' : undefined} aria-label={`Delete ${c.name}`}>Delete</button></div>
          )}
        </li>))}
      </ul>
    </div>
  )
}
