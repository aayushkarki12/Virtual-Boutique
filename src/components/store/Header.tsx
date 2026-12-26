'use client'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { useEffect, useState } from 'react'
import { SITE_NAME } from '@/lib/config'
import { useStore } from './StoreProvider'

const LINKS = [
  ['Boutique', '/'],
  ['Handbags', '/collection?section=handbags'],
  ['Jewellery', '/collection?section=jewellery'],
  ['Accessories', '/collection?section=accessories']
]

export default function Header() {
  const pathname = usePathname()
  const { user, ready } = useStore()
  const [open, setOpen] = useState(false)
  useEffect(() => setOpen(false), [pathname])
  const links = [...LINKS, ['Search', '/collection']]
  const account = !ready ? null : user
    ? <><Link href="/account" className="hover:text-brass">Account</Link>{user.role === 'admin' && <Link href="/admin" className="hover:text-brass">Admin</Link>}</>
    : <Link href="/login" className="hover:text-brass">Sign in</Link>
  return (
    <header className="site-header sticky top-0 z-30 border-b border-ink/10 bg-ivory/95">
      <div className="shell flex h-16 items-center justify-between gap-6">
        <Link href="/" className="font-display text-[1.7rem] tracking-[.06em]">{SITE_NAME}</Link>
        <nav className="hidden gap-7 lg:flex" aria-label="Main">{links.map(([label, href]) => <Link key={label} href={href} className="hover:text-brass">{label}</Link>)}</nav>
        <div className="hidden min-w-[8rem] justify-end gap-6 lg:flex">{account}</div>
        <button className="btn btn-quiet btn-small lg:hidden" aria-expanded={open} aria-controls="menu" onClick={() => setOpen(!open)}>{open ? 'Close' : 'Menu'}</button>
      </div>
      {open && (
        <nav id="menu" aria-label="Main" className="shell flex flex-col border-t border-ink/10 py-3 text-lg lg:hidden [&>a]:py-2.5" onClick={() => setOpen(false)}>
          {links.map(([label, href]) => <Link key={label} href={href}>{label}</Link>)}{account}
        </nav>
      )}
    </header>
  )
}
