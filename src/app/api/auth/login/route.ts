import { z } from 'zod'
import { ApiError, body, route } from '@/lib/api'
import { checkPassword, recordAttempt, startSession, tooManyAttempts } from '@/lib/auth'
import { claimGuestCart } from '@/lib/cart'

const input = z.object({ email: z.string().trim().toLowerCase().max(200), password: z.string().max(200) })

export const POST = route(async req => {
  const { email, password } = await body(req, input)
  if (tooManyAttempts(email)) throw new ApiError('Too many attempts. Please wait ten minutes and try again.', 429)
  const userId = await checkPassword(email, password)
  recordAttempt(email, !!userId)
  if (!userId) throw new ApiError('Incorrect email or password.', 401)
  await claimGuestCart(userId)
  await startSession(userId)
})
