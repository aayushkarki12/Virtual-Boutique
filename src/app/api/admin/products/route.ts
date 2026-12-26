import { body, requireAdmin, route } from '@/lib/api'
import { productInput, saveProduct } from '@/lib/products'

export const POST = route(async req => {
  await requireAdmin()
  return { product: await saveProduct(await body(req, productInput)) }
})
