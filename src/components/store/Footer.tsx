import Link from 'next/link'
import { SITE_NAME } from '@/lib/config'

export default function Footer() {
  return (
    <footer className="site-footer bg-espresso text-plaster">
      <div className="shell flex flex-col gap-8 pb-28 pt-14 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="font-display text-4xl tracking-[.05em]">{SITE_NAME}</p>
          <p className="mt-3 max-w-xs text-plaster/75">Handbags, jewellery and accessories. Delivery is free on every order.</p>
        </div>
        <nav aria-label="Footer" className="flex flex-wrap gap-x-7 gap-y-3 sm:mr-40 [&>a:hover]:text-champagne">
          <Link href="/">Boutique</Link><Link href="/collection">Collection</Link><Link href="/account">Account</Link><Link href="/account?tab=wishlist">Wishlist</Link>
        </nav>
      </div>
    </footer>
  )
}
