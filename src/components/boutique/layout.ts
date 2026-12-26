import type { Product } from '@/lib/types'

/* Works out what stands where. Everything comes from the catalogue, so products
   added in the admin appear in the right part of the store on their own. */

export const ROOM = { left: -4.2, right: 4.2, height: 3.9, front: 7, back: -13 }
export const BAY = 1.2
const MIDDLE = -5.6

export type Piece = { key: string; product: Product; image: string }
export type Cabinet = { name: string; pieces: Piece[]; z: number }
export type Plan = ReturnType<typeof planStore>

const piece = (product: Product, image = product.images[0], place = 'shelf'): Piece => ({ key: `${place}:${product.id}:${image}`, product, image })

/** One piece per product, then extra colourways until the shelves look full. */
function fill(products: Product[], target: number, max: number): Piece[] {
  const pieces = products.slice(0, max).map(p => piece(p))
  const extras = products.flatMap(p => p.variants.filter(v => v.image && v.image !== p.images[0]).map(v => piece(p, v.image!)))
  for (const extra of extras) {
    if (pieces.length >= target) break
    pieces.splice((pieces.length * 5 + 3) % (pieces.length + 1), 0, extra)
  }
  return pieces
}

export function planStore(products: Product[]) {
  const shown = products.filter(p => p.images.length)
  const of = (section: string) => shown.filter(p => p.category.section === section)
  const bags = of('handbags')
  const featured = shown.filter(p => p.featured)
  const island = [...featured.filter(p => p.category.section === 'handbags'), ...featured, ...bags]
    .filter((p, i, all) => all.indexOf(p) === i).slice(0, 3)
    .map(p => piece(p, p.variants.find(v => v.image)?.image ?? undefined, 'island'))

  const window = [...bags].sort((a, b) => b.price - a.price).filter(p => !island.some(i => i.product === p)).slice(0, 2).map(p => piece(p, undefined, 'window'))

  const wall = fill(bags, 12, 18)
  const cols = Math.max(4, Math.ceil(wall.length / 3))

  const groups = new Map<string, Product[]>()
  for (const p of of('jewellery')) groups.set(p.category.name, [...(groups.get(p.category.name) ?? []), p])
  const names = [...groups.entries()].slice(0, 5)
  const cabinets: Cabinet[] = names.map(([name, list], i) => ({
    name, z: MIDDLE + (i - (names.length - 1) / 2) * -1.42, pieces: list.slice(0, 6).map(p => piece(p))
  }))

  return {
    island, window, wall, cols, cabinets,
    niches: of('accessories').slice(0, 8).map(p => piece(p)),
    middle: MIDDLE,
    wallWidth: cols * BAY,
    casesWidth: Math.max(1, cabinets.length) * 1.42
  }
}

export const STOPS = [
  { id: 'entrance', label: 'Entrance' },
  { id: 'featured', label: 'Featured' },
  { id: 'handbags', label: 'Handbags' },
  { id: 'accessories', label: 'Watches & sunglasses' },
  { id: 'jewellery', label: 'Jewellery' }
] as const
export type StopId = (typeof STOPS)[number]['id']
