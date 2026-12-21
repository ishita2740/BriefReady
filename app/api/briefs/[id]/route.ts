import { NextResponse } from 'next/server'
import { apiError, readJsonBody, rejectCrossSiteRequest, storageUnavailable, validationFailure } from '@/lib/api/errors'
import { getDb } from '@/lib/db'
import { deleteBrief, getBriefRecord, updateBrief } from '@/lib/server/brief-service'
import { getOwnerId } from '@/lib/server/owner'
import { briefIdSchema, updateBriefSchema } from '@/lib/validation/schemas'

export const runtime = 'nodejs'

type RouteContext = { params: Promise<{ id: string }> }

const NOT_FOUND_MESSAGE =
  'We could not find that brief. It may have been deleted, or it was created in a different browser session.'

async function readId(context: RouteContext) {
  const { id } = await context.params
  const parsed = briefIdSchema.safeParse(id)
  return parsed.success ? parsed.data : null
}

export async function GET(_request: Request, context: RouteContext) {
  if (!getDb()) return storageUnavailable()
  const briefId = await readId(context)
  if (!briefId) return apiError('NOT_FOUND', NOT_FOUND_MESSAGE, 404)

  const { ownerId } = await getOwnerId()

  try {
    const brief = await getBriefRecord(ownerId, briefId)
    if (!brief) return apiError('NOT_FOUND', NOT_FOUND_MESSAGE, 404)
    return NextResponse.json({ ok: true, mode: 'database', brief })
  } catch (error) {
    console.error('[briefready] load brief failed', error)
    return apiError('DATABASE_ERROR', 'This brief could not be loaded right now. Please try again.', 500)
  }
}

export async function PATCH(request: Request, context: RouteContext) {
  const blocked = rejectCrossSiteRequest(request)
  if (blocked) return blocked
  if (!getDb()) return storageUnavailable()
  const briefId = await readId(context)
  if (!briefId) return apiError('NOT_FOUND', NOT_FOUND_MESSAGE, 404)

  const { ownerId } = await getOwnerId()
  const body = await readJsonBody(request)
  if (!body.ok) return body.response

  const parsed = updateBriefSchema.safeParse(body.data)
  if (!parsed.success) return validationFailure(parsed.error)

  try {
    const updated = await updateBrief(ownerId, briefId, parsed.data)
    if (!updated) return apiError('NOT_FOUND', NOT_FOUND_MESSAGE, 404)
    return NextResponse.json({ ok: true, mode: 'database', id: updated.id, updatedAt: updated.updatedAt })
  } catch (error) {
    console.error('[briefready] update brief failed', error)
    return apiError('DATABASE_ERROR', 'Your changes could not be saved right now. Please try again.', 500)
  }
}

export async function DELETE(request: Request, context: RouteContext) {
  const blocked = rejectCrossSiteRequest(request)
  if (blocked) return blocked
  if (!getDb()) return storageUnavailable()
  const briefId = await readId(context)
  if (!briefId) return apiError('NOT_FOUND', NOT_FOUND_MESSAGE, 404)

  const { ownerId } = await getOwnerId()

  try {
    const deleted = await deleteBrief(ownerId, briefId)
    if (!deleted) return apiError('NOT_FOUND', NOT_FOUND_MESSAGE, 404)
    return NextResponse.json({ ok: true, mode: 'database' })
  } catch (error) {
    console.error('[briefready] delete brief failed', error)
    return apiError('DATABASE_ERROR', 'This brief could not be deleted right now. Please try again.', 500)
  }
}
