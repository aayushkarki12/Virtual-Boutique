import { ApiError, route, uuid } from '@/lib/api'
import { db } from '@/lib/db'

export const GET = route(async (_req, { id }) => {
  const { rows } = await db.query('SELECT content_type, data FROM images WHERE id = $1', [uuid(id)])
  if (!rows[0]) throw new ApiError('Not found.', 404)
  return new Response(new Uint8Array(rows[0].data), { headers: { 'Content-Type': rows[0].content_type, 'Cache-Control': 'public, max-age=31536000, immutable' } })
})
