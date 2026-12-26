export default function Loading() {
  return <div className="shell py-12" role="status" aria-label="Loading"><div className="skeleton h-14 w-80 max-w-full" /><div className="mt-10 grid grid-cols-2 gap-6 md:grid-cols-4">{Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton aspect-[1/1.25]" />)}</div></div>
}
