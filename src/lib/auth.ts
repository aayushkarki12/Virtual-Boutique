import 'server-only'
import { createHash, randomBytes } from 'node:crypto'
import { cache } from 'react'
import { cookies } from 'next/headers'
import bcrypt from 'bcryptjs'
import { db } from './db'
import type { User } from './types'

const COOKIE = 'boutique_session'
const DAYS = 14
const USER_COLUMNS = 'u.id, u.name, u.email, u.role, u.phone, u.address, u.city, u.postcode, u.country'

const hashToken = (token: string) => createHash('sha256').update(token).digest('hex')

export const cookieOptions = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/'
}

export const currentUser = cache(async (): Promise<User | null> => {
  const token = (await cookies()).get(COOKIE)?.value
  if (!token) return null
  const { rows } = await db.query(
    `SELECT ${USER_COLUMNS} FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = $1 AND s.expires_at > now()`,
    [hashToken(token)]
  )
  return rows[0] ?? null
})

export async function startSession(userId: string) {
  const token = randomBytes(32).toString('base64url')
  await db.query('DELETE FROM sessions WHERE expires_at < now()')
  await db.query('INSERT INTO sessions (token_hash, user_id, expires_at) VALUES ($1, $2, now() + make_interval(days => $3))', [hashToken(token), userId, DAYS])
  ;(await cookies()).set(COOKIE, token, { ...cookieOptions, maxAge: DAYS * 86400 })
}

export async function endSession() {
  const jar = await cookies()
  const token = jar.get(COOKIE)?.value
  if (token) await db.query('DELETE FROM sessions WHERE token_hash = $1', [hashToken(token)])
  jar.delete(COOKIE)
}

export const hashPassword = (password: string) => bcrypt.hash(password, 11)

/** Returns the user id, or null if the email or password is wrong. */
export async function checkPassword(email: string, password: string): Promise<string | null> {
  const { rows } = await db.query('SELECT id, password_hash FROM users WHERE email = $1', [email])
  // Compare against a dummy hash for unknown emails so timing does not reveal them.
  const hash = rows[0]?.password_hash ?? '$2b$11$C6UzMDM.H6dfI/f/IKcEeO7ZQZ1Z8s0p9b8Yq1eF3b0mYkq5dY9bW'
  const ok = await bcrypt.compare(password, hash)
  return ok && rows[0] ? rows[0].id : null
}

/* Simple per-process limiter: 8 failed sign-ins per email every 10 minutes. */
const attempts = new Map<string, { count: number; until: number }>()
export function tooManyAttempts(email: string) {
  const entry = attempts.get(email)
  return !!entry && entry.until > Date.now() && entry.count >= 8
}
export function recordAttempt(email: string, ok: boolean) {
  if (ok) return void attempts.delete(email)
  const entry = attempts.get(email)
  if (entry && entry.until > Date.now()) entry.count++
  else attempts.set(email, { count: 1, until: Date.now() + 600_000 })
}
