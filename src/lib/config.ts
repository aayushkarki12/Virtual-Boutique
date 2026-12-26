// Shared by the browser and the server.
export const SITE_NAME = 'Orvane'
export const SITE_TAGLINE = 'Handbags, jewellery and accessories'
export const CURRENCY = 'usd'

const formatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' })
export const money = (cents: number) => formatter.format(cents / 100)

/** Whole amounts without ".00", for shelf placards. */
export const shortMoney = (cents: number) => (cents % 100 ? money(cents) : money(cents).slice(0, -3))

export const shortOrderId = (id: string) => id.split('-')[0].toUpperCase()

/** Dates are formatted in UTC so the server and browser render the same text. */
export const formatDate = (iso: string) =>
  new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })

/** Only allow redirects to paths on this site. */
export const safePath = (next: unknown, fallback = '/') =>
  typeof next === 'string' && /^\/(?![/\\])/.test(next) ? next : fallback
