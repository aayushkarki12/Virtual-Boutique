import 'lenis/dist/lenis.css'
import './globals.css'
import '@/styles/card-and-receipt.css'
import type { Metadata, Viewport } from 'next'
import { Instrument_Sans, Marcellus } from 'next/font/google'
import type { ReactNode } from 'react'
import ProductViewer from '@/components/product/ProductViewer'
import CartPanel from '@/components/store/CartPanel'
import Footer from '@/components/store/Footer'
import Header from '@/components/store/Header'
import SmoothScroll from '@/components/store/SmoothScroll'
import { StoreProvider } from '@/components/store/StoreProvider'
import Toasts from '@/components/store/Toasts'
import Trolley from '@/components/store/Trolley'
import { SITE_NAME, SITE_TAGLINE } from '@/lib/config'

const display = Marcellus({ weight: '400', subsets: ['latin', 'latin-ext'], variable: '--font-marcellus' })
const sans = Instrument_Sans({ subsets: ['latin', 'latin-ext'], variable: '--font-instrument' })

export const metadata: Metadata = {
  title: { default: `${SITE_NAME}: ${SITE_TAGLINE}`, template: `%s | ${SITE_NAME}` },
  description: 'Walk through a virtual boutique of handbags, jewellery, watches and sunglasses. Pick pieces up, look closer and take them home.'
}
export const viewport: Viewport = { themeColor: '#f7f1e7' }

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${display.variable} ${sans.variable}`}>
      <body>
        <StoreProvider>
          <SmoothScroll />
          <a href="#main" className="sr-only z-[100] bg-ivory p-3 focus:not-sr-only focus:fixed">Skip to content</a>
          <Header />
          <main id="main" className="min-h-[70svh]">{children}</main>
          <Footer />
          <Trolley />
          <CartPanel />
          <ProductViewer />
          <Toasts />
        </StoreProvider>
      </body>
    </html>
  )
}
