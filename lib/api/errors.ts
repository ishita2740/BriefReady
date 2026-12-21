import { NextResponse } from 'next/server'
import type { ZodError } from 'zod'
import type { ApiErrorCode, ApiFailure } from '@/lib/types'

const MAX_BODY_BYTES = 1_000_000
const PREVIEW_ORIGIN_SUFFIXES = ['.vusercontent.net', '.v0.build', '.vercel.run']

export function apiError(code: ApiErrorCode, message: string, status: number) {
  return NextResponse.json<ApiFailure>({ ok: false, error: { code, message } }, { status })
}

export function storageUnavailable() {
  return apiError(
    'STORAGE_UNAVAILABLE',
    'The database is not configured, so briefs are being saved in this browser instead.',
    503,
  )
}

function safeHost(value: string | null | undefined) {
  if (!value) return null
  try {
    return new URL(value).host.toLowerCase()
  } catch {
    return null
  }
}

/**
 * The owner cookie is SameSite=None so the preview iframe can use it, which makes
 * this same-origin check the CSRF boundary for every mutating request.
 */
export function rejectCrossSiteRequest(request: Request) {
  if (request.headers.get('sec-fetch-site') === 'cross-site') {
    return apiError('FORBIDDEN', 'This request was blocked because it came from another site.', 403)
  }

  const origin = request.headers.get('origin')
  if (!origin) return null
  const originHost = safeHost(origin)
  if (!originHost) {
    return apiError('FORBIDDEN', 'This request was blocked because its origin was not recognised.', 403)
  }

  const requestHost = (
    request.headers.get('x-forwarded-host')?.split(',')[0] ??
    request.headers.get('host') ??
    safeHost(request.url) ??
    ''
  )
    .trim()
    .toLowerCase()

  if (originHost === requestHost) return null
  if (PREVIEW_ORIGIN_SUFFIXES.some((suffix) => originHost.endsWith(suffix))) return null
  if (PREVIEW_ORIGIN_SUFFIXES.some((suffix) => requestHost.endsWith(suffix))) return null

  return apiError('FORBIDDEN', 'This request was blocked because it came from another site.', 403)
}

export async function readJsonBody(
  request: Request,
): Promise<{ ok: true; data: unknown } | { ok: false; response: NextResponse }> {
  const declaredLength = Number(request.headers.get('content-length'))
  if (Number.isFinite(declaredLength) && declaredLength > MAX_BODY_BYTES) {
    return { ok: false, response: apiError('INVALID_INPUT', 'The request body is too large.', 413) }
  }

  let text: string
  try {
    text = await request.text()
  } catch {
    return { ok: false, response: apiError('INVALID_INPUT', 'The request body could not be read.', 400) }
  }

  if (text.length > MAX_BODY_BYTES) {
    return { ok: false, response: apiError('INVALID_INPUT', 'The request body is too large.', 413) }
  }

  try {
    return { ok: true, data: JSON.parse(text) }
  } catch {
    return { ok: false, response: apiError('INVALID_INPUT', 'The request body must be valid JSON.', 400) }
  }
}

export function validationFailure(error: ZodError) {
  const issue = error.issues[0]
  const field = issue?.path?.length ? `${issue.path.join('.')}: ` : ''
  return apiError('VALIDATION_FAILED', `${field}${issue?.message ?? 'The request was invalid.'}`.slice(0, 300), 400)
}
