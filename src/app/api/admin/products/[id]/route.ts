import { body, requireAdmin, route, uuid } from '@/lib/api'
import { deleteProduct, productInput, saveProduct } from '@/lib/products'

export const PUT = route(async (req, { id }) => {
  await requireAdmin()
  return { product: await saveProduct(await body(req, productInput), uuid(id)) }
})

export const DELETE = route(async (_req, { id }) => {
  await requireAdmin()
  await deleteProduct(uuid(id))
})
