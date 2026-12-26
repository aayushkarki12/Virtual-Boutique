// Loads the starter catalogue. Safe to re-run: existing rows are left alone,
// so changes made in the admin are never overwritten.
import fs from 'node:fs'
import path from 'node:path'
import { categories, discounts, products } from '../db/catalogue.mjs'
import { connect, inTransaction, root } from './db.mjs'

const image = file => {
  if (!fs.existsSync(path.join(root, 'public/products', `${file}.webp`))) throw new Error(`Missing image: ${file}.webp`)
  return `/products/${file}.webp`
}

const client = await connect()
let added = 0
try {
  await inTransaction(client, async () => {
    for (const [i, c] of categories.entries()) {
      await client.query('INSERT INTO categories (slug, name, description, section, position) VALUES ($1, $2, $3, $4, $5) ON CONFLICT (slug) DO NOTHING', [c.slug, c.name, c.description, c.section, i])
    }
    for (const [i, p] of products.entries()) {
      const { rows } = await client.query(
        `INSERT INTO products (slug, name, description, material, dimensions, category_id, price_cents, compare_at_cents, is_featured, created_at)
         VALUES ($1, $2, $3, $4, $5, (SELECT id FROM categories WHERE slug = $6), $7, $8, $9, now() - make_interval(hours => $10))
         ON CONFLICT (slug) DO NOTHING RETURNING id`,
        [p.slug, p.name, p.description, p.material, p.dimensions, p.category, p.price * 100, p.compareAt ? p.compareAt * 100 : null, !!p.featured, i])
      if (!rows[0]) continue
      added++
      for (const [n, file] of [p.slug, `${p.slug}-photo`].entries()) {
        await client.query('INSERT INTO product_images (product_id, url, position) VALUES ($1, $2, $3)', [rows[0].id, image(file), n])
      }
      for (const [n, v] of p.variants.entries()) {
        await client.query('INSERT INTO product_variants (product_id, name, swatch, image, stock, position) VALUES ($1, $2, $3, $4, $5, $6)',
          [rows[0].id, v.name, v.swatch ?? null, v.image ? image(`${p.slug}-${v.image}`) : null, v.stock, n])
      }
    }
    for (const d of discounts) await client.query('INSERT INTO discounts (code, percent, min_cents) VALUES ($1, $2, $3) ON CONFLICT DO NOTHING', [d.code, d.percent, d.min * 100])
  })
  console.log(`Added ${added} new products (${products.length} in the starter catalogue).`)
} finally {
  await client.end()
}
