import 'server-only'
import { z } from 'zod'
import { ApiError } from './api'
import { db, transaction, type Db } from './db'
import type { Category, Product, Section } from './types'

const SELECT = `
  SELECT p.*, c.slug AS category_slug, c.name AS category_name, c.section,
    COALESCE((SELECT json_agg(i.url ORDER BY i.position, i.id) FROM product_images i WHERE i.product_id = p.id), '[]') AS images,
    COALESCE((SELECT json_agg(json_build_object('id', v.id, 'name', v.name, 'swatch', v.swatch, 'image', v.image, 'stock', v.stock) ORDER BY v.position, v.name)
              FROM product_variants v WHERE v.product_id = p.id), '[]') AS variants,
    COALESCE((SELECT sum(v.stock)::int FROM product_variants v WHERE v.product_id = p.id), 0) AS stock
  FROM products p JOIN categories c ON c.id = p.category_id`

function toProduct(r: any): Product {
  return {
    id: r.id, slug: r.slug, name: r.name, description: r.description, material: r.material, dimensions: r.dimensions,
    category: { slug: r.category_slug, name: r.category_name, section: r.section },
    price: r.price_cents, compareAt: r.compare_at_cents, featured: r.is_featured, active: r.is_active,
    images: r.images, variants: r.variants, stock: r.stock, createdAt: r.created_at.toISOString()
  }
}

const SORTS: Record<string, string> = {
  featured: 'p.is_featured DESC, p.created_at DESC',
  newest: 'p.created_at DESC',
  'price-asc': 'p.price_cents ASC',
  'price-desc': 'p.price_cents DESC',
  name: 'p.name ASC'
}

export type ProductFilters = {
  q?: string; category?: string; section?: string; material?: string[]
  min?: number; max?: number; inStock?: boolean; sort?: string; includeHidden?: boolean; ids?: string[]
}

export async function listProducts(f: ProductFilters = {}): Promise<Product[]> {
  const where: string[] = []
  const params: unknown[] = []
  const add = (sql: (p: string) => string, value: unknown) => {
    params.push(value)
    where.push(sql(`$${params.length}`))
  }
  if (!f.includeHidden) where.push('p.is_active')
  if (f.ids) add(p => `p.id = ANY(${p}::uuid[])`, f.ids)
  // Matches the start of words, so "ring" finds rings but not earrings.
  for (const word of f.q?.trim().split(/\s+/).slice(0, 8) ?? []) {
    if (word) add(p => `concat_ws(' ', p.name, p.description, p.material, c.name) ~* ${p}`, `(^|\\W)${word.replace(/[^\p{L}\p{N}\s]/gu, '\\$&').replace(/s$/i, '')}`)
  }
  if (f.category) add(p => `c.slug = ${p}`, f.category)
  if (f.section) add(p => `c.section = ${p}`, f.section)
  if (f.material?.length) add(p => `p.material = ANY(${p}::text[])`, f.material)
  if (f.min) add(p => `p.price_cents >= ${p}`, Math.round(f.min * 100))
  if (f.max) add(p => `p.price_cents <= ${p}`, Math.round(f.max * 100))
  if (f.inStock) where.push('EXISTS (SELECT 1 FROM product_variants v WHERE v.product_id = p.id AND v.stock > 0)')
  const { rows } = await db.query(
    `${SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY ${SORTS[f.sort ?? ''] ?? SORTS.featured}, p.name LIMIT 500`,
    params
  )
  return rows.map(toProduct)
}

export async function getProduct(slug: string): Promise<Product | null> {
  const { rows } = await db.query(`${SELECT} WHERE p.slug = $1 AND p.is_active`, [slug])
  return rows[0] ? toProduct(rows[0]) : null
}

export async function getProductById(id: string): Promise<Product | null> {
  const { rows } = await db.query(`${SELECT} WHERE p.id = $1`, [id])
  return rows[0] ? toProduct(rows[0]) : null
}

/** Same category first, then the same section, closest in price. */
export async function relatedProducts(product: Product, limit = 4): Promise<Product[]> {
  const { rows } = await db.query(
    `${SELECT} WHERE p.is_active AND p.id <> $1
     ORDER BY (c.slug = $2) DESC, (c.section = $3) DESC, abs(p.price_cents - $4) LIMIT $5`,
    [product.id, product.category.slug, product.category.section, product.price, limit]
  )
  return rows.map(toProduct)
}

export async function listCategories(): Promise<Category[]> {
  const { rows } = await db.query(
    `SELECT c.*, count(p.id) FILTER (WHERE p.is_active)::int AS product_count
     FROM categories c LEFT JOIN products p ON p.category_id = c.id GROUP BY c.id ORDER BY c.position, c.name`
  )
  return rows.map(r => ({ id: r.id, slug: r.slug, name: r.name, description: r.description, section: r.section, position: r.position, productCount: r.product_count }))
}

export async function listMaterials(): Promise<string[]> {
  const { rows } = await db.query("SELECT DISTINCT material FROM products WHERE is_active AND material <> '' ORDER BY 1")
  return rows.map(r => r.material)
}

/* ---------- Admin ---------- */

export const slugify = (text: string) =>
  text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '')

const imageUrl = z.string().trim().regex(/^\/(products|api\/images)\/[\w.\-/]+$/, 'Upload images with the upload button.')

export const productInput = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(120),
  description: z.string().trim().max(3000).default(''),
  material: z.string().trim().max(80).default(''),
  dimensions: z.string().trim().max(120).default(''),
  category: z.string().min(1, 'Choose a category.'),
  price: z.number('Enter a price.').int().positive('Price must be more than 0.').max(100_000_000),
  compareAt: z.number().int().positive().nullable().default(null),
  featured: z.boolean().default(false),
  active: z.boolean().default(true),
  images: z.array(imageUrl).min(1, 'Add at least one image.').max(8),
  variants: z.array(z.object({
    id: z.uuid().optional(),
    name: z.string().trim().min(1, 'Every variant needs a name.').max(60),
    swatch: z.string().regex(/^#[0-9a-f]{6}$/i, 'Swatches must be hex colours.').nullable().default(null),
    image: imageUrl.nullable().default(null),
    stock: z.number('Enter the stock.').int('Stock must be a whole number.').min(0, 'Stock cannot be negative.').max(100_000)
  })).min(1, 'Add at least one variant.').max(20)
}).refine(p => p.compareAt === null || p.compareAt > p.price, 'The original price must be higher than the price.')
  .refine(p => new Set(p.variants.map(v => v.name.toLowerCase())).size === p.variants.length, 'Variant names must be different.')

export type ProductInput = z.infer<typeof productInput>

async function saveDetails(tx: Db, id: string, input: ProductInput) {
  await tx.query('DELETE FROM product_images WHERE product_id = $1', [id])
  await tx.query('INSERT INTO product_images (product_id, url, position) SELECT $1, url, n FROM unnest($2::text[]) WITH ORDINALITY AS t(url, n)', [id, input.images])
  const keep = input.variants.flatMap(v => (v.id ? [v.id] : []))
  await tx.query('DELETE FROM product_variants WHERE product_id = $1 AND NOT (id = ANY($2::uuid[]))', [id, keep])
  // Free the names first so two variants can swap names.
  await tx.query("UPDATE product_variants SET name = 'tmp-' || id WHERE product_id = $1", [id])
  for (const [position, v] of input.variants.entries()) {
    const values = [id, v.name, v.swatch, v.image, v.stock, position]
    if (v.id) await tx.query('UPDATE product_variants SET name = $2, swatch = $3, image = $4, stock = $5, position = $6 WHERE product_id = $1 AND id = $7', [...values, v.id])
    else await tx.query('INSERT INTO product_variants (product_id, name, swatch, image, stock, position) VALUES ($1, $2, $3, $4, $5, $6)', values)
  }
}

async function categoryId(tx: Db, slug: string): Promise<number> {
  const { rows } = await tx.query('SELECT id FROM categories WHERE slug = $1', [slug])
  if (!rows[0]) throw new ApiError('Choose a category.')
  return rows[0].id
}

export async function saveProduct(input: ProductInput, id?: string): Promise<Product> {
  const savedId = await transaction(async tx => {
    const base = [input.name, input.description, input.material, input.dimensions, await categoryId(tx, input.category), input.price, input.compareAt, input.featured, input.active]
    if (id) {
      const { rowCount } = await tx.query(
        `UPDATE products SET name = $1, description = $2, material = $3, dimensions = $4, category_id = $5, price_cents = $6,
           compare_at_cents = $7, is_featured = $8, is_active = $9, updated_at = now() WHERE id = $10`, [...base, id])
      if (!rowCount) throw new ApiError('Product not found.', 404)
    } else {
      const slug = slugify(input.name) || 'product'
      const taken = new Set((await tx.query('SELECT slug FROM products WHERE slug LIKE $1', [`${slug}%`])).rows.map(r => r.slug))
      let unique = slug
      for (let n = 2; taken.has(unique); n++) unique = `${slug}-${n}`
      const { rows } = await tx.query(
        `INSERT INTO products (name, description, material, dimensions, category_id, price_cents, compare_at_cents, is_featured, is_active, slug)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) RETURNING id`, [...base, unique])
      id = rows[0].id as string
    }
    await saveDetails(tx, id!, input)
    return id!
  })
  return (await getProductById(savedId))!
}

export async function deleteProduct(id: string) {
  const { rowCount } = await db.query('DELETE FROM products WHERE id = $1', [id])
  if (!rowCount) throw new ApiError('Product not found.', 404)
}

export const categoryInput = z.object({
  name: z.string().trim().min(1, 'Enter a name.').max(60),
  description: z.string().trim().max(300).default(''),
  section: z.enum(['handbags', 'jewellery', 'accessories'] satisfies Section[])
})

export async function saveCategory(input: z.infer<typeof categoryInput>, id?: number) {
  if (id) {
    const { rowCount } = await db.query('UPDATE categories SET name = $1, description = $2, section = $3 WHERE id = $4', [input.name, input.description, input.section, id])
    if (!rowCount) throw new ApiError('Category not found.', 404)
    return
  }
  const { rowCount } = await db.query(
    `INSERT INTO categories (slug, name, description, section, position)
     VALUES ($1, $2, $3, $4, (SELECT COALESCE(max(position), 0) + 1 FROM categories)) ON CONFLICT (slug) DO NOTHING`,
    [slugify(input.name) || 'category', input.name, input.description, input.section])
  if (!rowCount) throw new ApiError('A category with that name already exists.', 409)
}

export async function deleteCategory(id: number) {
  const { rows } = await db.query('SELECT 1 FROM products WHERE category_id = $1 LIMIT 1', [id])
  if (rows.length) throw new ApiError('Move or delete the products in this category first.', 409)
  await db.query('DELETE FROM categories WHERE id = $1', [id])
}
