import { body, requireAdmin, route } from '@/lib/api'
import { categoryInput, listCategories, saveCategory } from '@/lib/products'

export const POST = route(async req => {
  await requireAdmin()
  await saveCategory(await body(req, categoryInput))
  return { categories: await listCategories() }
})
