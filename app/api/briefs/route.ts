import { NextResponse } from 'next/server'
import { apiError, readJsonBody, rejectCrossSiteRequest, storageUnavailable, validationFailure } from '@/lib/api/errors'
import { getDb } from '@/lib/db'
import { BriefConflictError, createBrief, listBriefs } from '@/lib/server/brief-service'
import { getOwnerId } from '@/lib/server/owner'
import { createBriefSchema } from '@/lib/validation/schemas'

export const runtime = 'nodejs'

export async function GET() {
  if (!getDb()) return storageUnavailable()
  const { ownerId } = await getOwnerId()

  try {
    const briefs = await listBriefs(ownerId)
    return NextResponse.json({ ok: true, mode: 'database', briefs })
  } catch (error) {
    console.error('[briefready] list briefs failed', error)
    return apiError('DATABASE_ERROR', 'Your briefs could not be loaded right now. Please try again.', 500)
  }
}

export async function POST(request: Request) {
  const blocked = rejectCrossSiteRequest(request)
  if (blocked) return blocked
  if (!getDb()) return storageUnavailable()
  const { ownerId } = await getOwnerId()

  const body = await readJsonBody(request)
  if (!body.ok) return body.response

  const parsed = createBriefSchema.safeParse(body.data)
  if (!parsed.success) return validationFailure(parsed.error)

  try {
    const brief = await createBrief(ownerId, parsed.data)
    return NextResponse.json({ ok: true, mode: 'database', brief }, { status: 201 })
  } catch (error) {
    if (error instanceof BriefConflictError) {
      return apiError('CONFLICT', 'That brief already exists. Open it from My Briefs instead.', 409)
    }
    console.error('[briefready] create brief failed', error)
    return apiError('DATABASE_ERROR', 'The brief could not be saved right now. Please try again.', 500)
  }
}
