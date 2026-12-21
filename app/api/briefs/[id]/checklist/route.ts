import { NextResponse } from 'next/server'
import { apiError, readJsonBody, rejectCrossSiteRequest, storageUnavailable, validationFailure } from '@/lib/api/errors'
import { getDb } from '@/lib/db'
import { BriefItemConflictError, replaceChecklist } from '@/lib/server/brief-service'
import { getOwnerId } from '@/lib/server/owner'
import { briefIdSchema, checklistPayloadSchema } from '@/lib/validation/schemas'

export const runtime = 'nodejs'

type RouteContext = { params: Promise<{ id: string }> }

export async function PATCH(request: Request, context: RouteContext) {
  const blocked = rejectCrossSiteRequest(request)
  if (blocked) return blocked
  if (!getDb()) return storageUnavailable()

  const { id } = await context.params
  const briefId = briefIdSchema.safeParse(id)
  if (!briefId.success) return apiError('NOT_FOUND', 'We could not find that brief.', 404)

  const { ownerId } = await getOwnerId()
  const body = await readJsonBody(request)
  if (!body.ok) return body.response

  const parsed = checklistPayloadSchema.safeParse(body.data)
  if (!parsed.success) return validationFailure(parsed.error)

  try {
    const items = await replaceChecklist(ownerId, briefId.data, parsed.data.items)
    if (!items) return apiError('NOT_FOUND', 'We could not find that brief.', 404)
    return NextResponse.json({ ok: true, mode: 'database', items })
  } catch (error) {
    if (error instanceof BriefItemConflictError) {
      return apiError('CONFLICT', 'One of these checklist items clashes with another brief. Reload and try again.', 409)
    }
    console.error('[briefready] save checklist failed', error)
    return apiError('DATABASE_ERROR', 'The checklist could not be saved right now. Please try again.', 500)
  }
}
