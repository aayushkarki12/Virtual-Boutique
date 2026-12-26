import { ApiError, requireAdmin, route } from '@/lib/api'
import { db } from '@/lib/db'

const MAX_BYTES = 6 * 1024 * 1024

/** Works out the type from the file's first bytes, not from its name. */
function sniff(b: Buffer) {
  if (b.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))) return 'image/png'
  if (b.subarray(0, 3).equals(Buffer.from('ffd8ff', 'hex'))) return 'image/jpeg'
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp'
  return null
}

export const POST = route(async req => {
  await requireAdmin()
  const file = (await req.formData()).get('file')
  if (!(file instanceof File)) throw new ApiError('Choose an image.')
  if (file.size > MAX_BYTES) throw new ApiError('Images must be 6 MB or smaller.')
  const data = Buffer.from(await file.arrayBuffer())
  const type = sniff(data)
  if (!type) throw new ApiError('Use a PNG, JPEG or WebP image.')
  const { rows } = await db.query('INSERT INTO images (content_type, data) VALUES ($1, $2) RETURNING id', [type, data])
  return { url: `/api/images/${rows[0].id}` }
})
