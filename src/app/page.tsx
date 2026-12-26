import Boutique from '@/components/boutique/Boutique'
import { listProducts } from '@/lib/products'

export const dynamic = 'force-dynamic'

export default async function Home() {
  return <Boutique products={await listProducts()} />
}
