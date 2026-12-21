import { randomUUID } from 'node:crypto'
import { cookies } from 'next/headers'

const OWNER_COOKIE = 'briefready_owner'
const UUID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
const ONE_YEAR_SECONDS = 60 * 60 * 24 * 365

/**
 * Reads the anonymous owner id from an httpOnly cookie, minting one on first visit.
 * Must only be called from Route Handlers or Server Actions (it writes cookies).
 * The preview runs inside a cross-site iframe, where SameSite=None is required.
 */
export async function getOwnerId(): Promise<{ ownerId: string; isNew: boolean }> {
  const cookieStore = await cookies()
  const existing = cookieStore.get(OWNER_COOKIE)?.value
  if (existing && UUID_PATTERN.test(existing)) {
    return { ownerId: existing, isNew: false }
  }

  const ownerId = randomUUID()
  cookieStore.set(OWNER_COOKIE, ownerId, {
    httpOnly: true,
    sameSite: 'none',
    secure: true,
    path: '/',
    maxAge: ONE_YEAR_SECONDS,
  })
  return { ownerId, isNew: true }
}
