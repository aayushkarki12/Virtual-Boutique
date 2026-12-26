'use client'
export default function ErrorPage({ reset }: { reset: () => void }) {
  return <div className="shell flex flex-col items-start gap-6 py-28"><h1 className="page-title">Something went wrong</h1><p className="text-stone">It was on our side. Please try again.</p><button className="btn" onClick={reset}>Try again</button></div>
}
