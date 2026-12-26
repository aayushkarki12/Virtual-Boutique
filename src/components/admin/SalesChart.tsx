'use client'
import { useState } from 'react'
import { money, shortMoney } from '@/lib/config'

type Day = { day: string; revenue: number; orders: number }
const label = (day: string) => new Date(`${day}T12:00:00`).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })

/** A round number at or above the highest day, for the top of the axis. */
function ceiling(cents: number) {
  if (!cents) return 100_00
  const step = 10 ** Math.floor(Math.log10(cents))
  return [1, 2, 4, 5, 10].map(m => m * step).find(n => n >= cents)!
}

export default function SalesChart({ days, total }: { days: Day[]; total: number }) {
  const [active, setActive] = useState<number | null>(null)
  const top = ceiling(Math.max(...days.map(d => d.revenue)))
  const shown = active === null ? null : days[active]
  return (
    <section>
      <h2 className="text-2xl">Revenue, last 30 days</h2>
      <p className="mb-5 mt-1 text-stone">{total ? `${money(total)} in paid orders` : 'No paid orders in this period.'}</p>
      <div className="flex gap-3">
        <div className="flex h-56 flex-col justify-between text-right text-sm tabular-nums text-stone" aria-hidden="true">{[top, top / 2, 0].map(v => <span key={v} className="-my-2.5">{shortMoney(v)}</span>)}</div>
        <div className="relative h-56 min-w-0 flex-1" onPointerLeave={() => setActive(null)}>
          {[0, 50, 100].map(y => <div key={y} className="absolute inset-x-0 h-px bg-ink/12" style={{ top: `${y}%` }} />)}
          <div className="absolute inset-0 flex">
            {days.map((d, i) => (
              <button key={d.day} type="button" className="group flex h-full min-w-0 flex-1 items-end justify-center px-px outline-none" aria-label={`${label(d.day)}: ${money(d.revenue)}, ${d.orders} orders`}
                onPointerEnter={() => setActive(i)} onFocus={() => setActive(i)} onBlur={() => setActive(null)}>
                <span className={`w-full max-w-6 rounded-t-[4px] group-focus-visible:outline-2 ${active === i ? 'bg-walnut' : 'bg-[#9a6410]'}`} style={{ height: d.revenue ? `max(3px, ${(d.revenue / top) * 100}%)` : 0 }} />
              </button>
            ))}
          </div>
          {shown && active !== null && (
            <div className="pointer-events-none absolute -top-3 z-10 whitespace-nowrap rounded-[3px] bg-espresso px-3 py-2 text-ivory" style={{ left: `${((active + 0.5) / days.length) * 100}%`, transform: `translateX(-${(active / days.length) * 100}%)` }}>
              <p className="font-medium">{money(shown.revenue)}</p><p className="text-sm text-ivory/80">{label(shown.day)}, {shown.orders} {shown.orders === 1 ? 'order' : 'orders'}</p>
            </div>
          )}
        </div>
      </div>
      <div className="ml-14 mt-3 flex justify-between text-sm text-stone" aria-hidden="true">{[0, 10, 20, 29].map(i => <span key={i}>{label(days[i].day)}</span>)}</div>
      <details className="mt-4"><summary className="link inline-block cursor-pointer text-stone">Show as a table</summary>
        <table className="table mt-3 max-w-md"><thead><tr><th>Day</th><th>Orders</th><th>Revenue</th></tr></thead><tbody>{days.filter(d => d.orders).map(d => <tr key={d.day}><td>{label(d.day)}</td><td>{d.orders}</td><td className="tabular-nums">{money(d.revenue)}</td></tr>)}</tbody></table>
        <p className="mt-2 text-sm text-stone">Days without paid orders are left out.</p>
      </details>
    </section>
  )
}
