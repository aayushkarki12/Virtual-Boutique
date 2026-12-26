import { ApiError, body, requireAdmin, route } from '@/lib/api'
import { categoryInput, deleteCategory, listCategories, saveCategory } from '@/lib/products'

const parseId = (value: string) => {
  if (!/^\d{1,9}$/.test(value)) throw new ApiError('Category not found.', 404)
  return Number(value)
}

export const PUT = route(async (req, { id }) => {
  await requireAdmin()
  await saveCategory(await body(req, categoryInput), parseId(id))
  return { categories: await listCategories() }
})

export const DELETE = route(async (_req, { id }) => {
  await requireAdmin()
  await deleteCategory(parseId(id))
  return { categories: await listCategories() }
})
