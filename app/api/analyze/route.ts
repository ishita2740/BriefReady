import { NextResponse } from 'next/server'
import { AnalysisError, analyzeClientRequest } from '@/lib/ai/analyze'
import { apiError, readJsonBody, rejectCrossSiteRequest, validationFailure } from '@/lib/api/errors'
import { getOwnerId } from '@/lib/server/owner'
import { checkRateLimit } from '@/lib/server/rate-limit'
import { analyzeRequestSchema } from '@/lib/validation/schemas'

export const runtime = 'nodejs'
export const maxDuration = 60

const STATUS_BY_CODE: Record<string, number> = {
  AI_AUTH_FAILED: 401,
  AI_FORBIDDEN: 403,
  AI_TIMEOUT: 504,
  AI_RATE_LIMITED: 429,
  AI_INVALID_OUTPUT: 422,
  AI_UNAVAILABLE: 502,
}

function clientAddress(request: Request) {
  const forwarded = request.headers.get('x-forwarded-for')?.split(',')[0]?.trim()
  return forwarded || request.headers.get('x-real-ip')?.trim() || null
}

export async function POST(request: Request) {
  const blocked = rejectCrossSiteRequest(request)
  if (blocked) return blocked

  const { ownerId } = await getOwnerId()

  // The cookie-less request path mints a fresh owner id, so the IP bucket is
  // what actually stops a client from resetting its own rate limit.
  const ownerLimit = checkRateLimit(`analyze:owner:${ownerId}`, 12, 60_000)
  const address = clientAddress(request)
  const addressLimit = address ? checkRateLimit(`analyze:ip:${address}`, 30, 60_000) : null
  const limit = !ownerLimit.allowed ? ownerLimit : addressLimit && !addressLimit.allowed ? addressLimit : null
  if (limit) {
    const response = apiError(
      'RATE_LIMITED',
      `You've run several analyses in a row. Please try again in ${limit.retryAfterSeconds} seconds.`,
      429,
    )
    response.headers.set('Retry-After', String(limit.retryAfterSeconds))
    return response
  }

  const body = await readJsonBody(request)
  if (!body.ok) return body.response

  const parsed = analyzeRequestSchema.safeParse(body.data)
  if (!parsed.success) return validationFailure(parsed.error)

  try {
    const analysis = await analyzeClientRequest(parsed.data.requestText)
    return NextResponse.json({ ok: true, analysis })
  } catch (error) {
    if (error instanceof AnalysisError) {
      const response = apiError(error.code, error.message, STATUS_BY_CODE[error.code] ?? 502)
      if (error.code === 'AI_RATE_LIMITED' && error.retryAfterSeconds) {
        response.headers.set('Retry-After', String(error.retryAfterSeconds))
      }
      return response
    }
    console.error('[briefready] analyze failed', error)
    return apiError('INTERNAL_ERROR', 'Something went wrong while analysing the request. Please try again.', 500)
  }
}
