import { z } from 'zod'
import { ApiError, body, route } from '@/lib/api'
import { hashPassword, startSession } from '@/lib/auth'
import { claimGuestCart } from '@/lib/cart'
import { db } from '@/lib/db'

const input = z.object({
  name: z.string().trim().min(2, 'Enter your name.').max(100),
  email: z.email('Enter a valid email address.').max(200).transform(e => e.toLowerCase()),
  // bcrypt ignores everything after 72 bytes.
  password: z.string().min(8, 'Use at least 8 characters.').max(72, 'Use 72 characters or fewer.')
})

export const POST = route(async req => {
  const { name, email, password } = await body(req, input)
  const { rows } = await db.query('INSERT INTO users (name, email, password_hash) VALUES ($1, $2, $3) ON CONFLICT (email) DO NOTHING RETURNING id', [name, email, await hashPassword(password)])
  if (!rows[0]) throw new ApiError('An account with this email already exists.', 409)
  await claimGuestCart(rows[0].id)
  await startSession(rows[0].id)
})
