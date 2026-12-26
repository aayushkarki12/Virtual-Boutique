import Link from 'next/link'

export default function NotFound() {
  return <div className="shell flex flex-col items-start gap-6 py-28"><h1 className="page-title">That shelf is empty</h1><p className="text-stone">The page has moved or never existed.</p><Link href="/" className="btn">Back to the boutique</Link></div>
}
