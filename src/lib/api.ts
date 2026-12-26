import 'server-only'
import { NextResponse, type NextRequest } from 'next/server'
import { z } from 'zod'
import { currentUser } from './auth'
import type { User } from './types'

/** An error whose message is safe to show to the customer. */
export class ApiError extends Error {
  constructor(message: string, public status = 400) {
    super(message)
  }
}

type Ctx = { params: Promise<Record<string, string>> }

/** Wraps a route: blocks cross-site writes and turns errors into JSON. */
export function route(fn: (req: NextRequest, params: Record<string, string>) => Promise<unknown>) {
  return async (req: NextRequest, ctx: Ctx) => {
    try {
      const origin = req.headers.get('origin')
      if (req.method !== 'GET' && origin && new URL(origin).host !== req.headers.get('host')) {
        throw new ApiError('Request blocked.', 403)
      }
      const result = await fn(req, await ctx.params)
      return result instanceof Response ? result : NextResponse.json(result ?? { ok: true })
    } catch (err) {
      if (err instanceof ApiError) return NextResponse.json({ error: err.message }, { status: err.status })
      if (err instanceof z.ZodError) return NextResponse.json({ error: err.issues[0]?.message ?? 'Check the form and try again.' }, { status: 400 })
      console.error(`${req.method} ${req.nextUrl.pathname}`, err)
      return NextResponse.json({ error: 'Something went wrong. Please try again.' }, { status: 500 })
    }
  }
}

export async function body<T>(req: NextRequest, schema: z.ZodType<T>): Promise<T> {
  let json: unknown
  try {
    json = await req.json()
  } catch {
    throw new ApiError('Invalid request.')
  }
  return schema.parse(json)
}

export async function requireUser(): Promise<User> {
  const user = await currentUser()
  if (!user) throw new ApiError('Please sign in.', 401)
  return user
}

export async function requireAdmin(): Promise<User> {
  const user = await requireUser()
  if (user.role !== 'admin') throw new ApiError('Admins only.', 403)
  return user
}

export function uuid(value: string) {
  const parsed = z.uuid().safeParse(value)
  if (!parsed.success) throw new ApiError('Not found.', 404)
  return parsed.data
}
