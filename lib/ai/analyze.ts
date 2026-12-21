import Groq from 'groq-sdk'
import { buildAnalysisResult } from '@/lib/ai/analysis-builder'
import { normalizeWhitespace } from '@/lib/ai/evidence'
import { ANALYSIS_SYSTEM_PROMPT, buildAnalysisUserPrompt, buildRepairUserPrompt } from '@/lib/ai/prompt'
import { ANALYSIS_JSON_SCHEMA, aiAnalysisSchema, type AiAnalysisOutput } from '@/lib/ai/schema'
import type { AnalysisResult, ApiErrorCode } from '@/lib/types'

const PRIMARY_MODEL = process.env.GROQ_MODEL?.trim() || 'openai/gpt-oss-120b'
// Fallbacks stay within the models Groq currently serves with strict JSON schema support.
const FALLBACK_MODELS = ['openai/gpt-oss-20b', 'qwen/qwen3.8-27b', 'openai/gpt-oss-120b']
const MODELS = Array.from(new Set([PRIMARY_MODEL, ...FALLBACK_MODELS]))
const REQUEST_TIMEOUT_MS = 40_000
const TOTAL_BUDGET_MS = 52_000
const MAX_COMPLETION_TOKENS = 8000

export class AnalysisError extends Error {
  code: ApiErrorCode
  retryAfterSeconds?: number

  constructor(code: ApiErrorCode, message: string, retryAfterSeconds?: number) {
    super(message)
    this.name = 'AnalysisError'
    this.code = code
    this.retryAfterSeconds = retryAfterSeconds
  }
}

const MESSAGES = {
  missingKey: 'AI analysis is not configured yet. Add a GROQ_API_KEY to the project environment and restart the server.',
  timeout: 'The analysis took longer than expected to respond. Please try again.',
  rateLimited: 'The analysis service rate limit has been exceeded.',
  unavailable: 'The analysis service is temporarily unavailable. Please try again shortly.',
  authFailed:
    'Authentication with the analysis service failed (401). Please check that GROQ_API_KEY is valid and active, then restart the server.',
  forbidden:
    'Access to the analysis service was denied (403). Please verify your API key has permission for the configured model and project.',
  invalidOutput:
    'The analysis service returned an unexpected response format. Please try again — rewording the request slightly can help.',
} as const

type GroqErrorLike = {
  status?: number
  name?: string
  message?: string
  code?: string
  headers?: { get?: (name: string) => string | null } & Record<string, unknown>
}

function headerValue(headers: GroqErrorLike['headers'], name: string) {
  if (!headers) return null
  if (typeof headers.get === 'function') return headers.get(name)
  const direct = headers[name] ?? headers[name.toLowerCase()] ?? headers[name.toUpperCase()]
  return typeof direct === 'string' ? direct : null
}

function parseRetryAfter(error: GroqErrorLike | undefined): number | undefined {
  const rawHeader = headerValue(error?.headers, 'retry-after')
  if (rawHeader) {
    const seconds = Number(rawHeader)
    if (Number.isFinite(seconds) && seconds > 0) return Math.ceil(seconds)
    const date = Date.parse(rawHeader)
    if (Number.isFinite(date)) return Math.max(1, Math.ceil((date - Date.now()) / 1000))
  }
  const match = (error?.message ?? '').match(/try again in\s+(\d+(?:\.\d+)?)\s*(ms|s)\b/i)
  if (!match) return undefined
  const value = Number(match[1])
  if (!Number.isFinite(value) || value <= 0) return undefined
  return Math.max(1, Math.ceil(match[2].toLowerCase() === 'ms' ? value / 1000 : value))
}

function isTimeout(error: unknown) {
  // The SDK subclasses Error without setting `.name`, so also check the constructor name and message.
  const candidate = error as GroqErrorLike | undefined
  const cause = (error as { cause?: { name?: string; message?: string; code?: string } } | undefined)?.cause
  const constructorName = (error as { constructor?: { name?: string } } | undefined)?.constructor?.name ?? ''
  const message = (candidate?.message ?? '').toLowerCase()
  return (
    candidate?.name === 'APIConnectionTimeoutError' ||
    constructorName === 'APIConnectionTimeoutError' ||
    candidate?.name === 'TimeoutError' ||
    candidate?.name === 'AbortError' ||
    cause?.name === 'TimeoutError' ||
    candidate?.code === 'ETIMEDOUT' ||
    cause?.code === 'ETIMEDOUT' ||
    cause?.code === 'UND_ERR_CONNECT_TIMEOUT' ||
    message.includes('timed out') ||
    message.includes('timeout')
  )
}

function isUnauthorized(error: unknown) {
  const candidate = error as GroqErrorLike | undefined
  return candidate?.status === 401 || candidate?.code === 'invalid_api_key'
}

function isPermissionDenied(error: unknown) {
  const status = (error as GroqErrorLike | undefined)?.status
  return status === 403
}

function isAuthProblem(error: unknown) {
  return isUnauthorized(error) || isPermissionDenied(error)
}

function isRateLimit(error: unknown) {
  const candidate = error as GroqErrorLike | undefined
  return candidate?.status === 429 || candidate?.code === 'rate_limit_exceeded'
}

function isModelProblem(error: unknown) {
  const candidate = error as GroqErrorLike | undefined
  if (!candidate) return false
  const message = (candidate.message ?? '').toLowerCase()
  return (
    candidate.status === 404 ||
    message.includes('model_decommissioned') ||
    message.includes('does not exist') ||
    message.includes('model_not_found') ||
    message.includes('invalid model') ||
    message.includes('unsupported model')
  )
}

/** Older chat models on the platform may reject strict schema or reasoning parameters. */
function isUnsupportedParameter(error: unknown) {
  const candidate = error as GroqErrorLike | undefined
  const message = (candidate?.message ?? '').toLowerCase()
  return (
    candidate?.status === 400 &&
    (message.includes('response_format') ||
      message.includes('json_schema') ||
      message.includes('reasoning_effort') ||
      message.includes('structured'))
  )
}

/** Strict mode rejects a generation that misses a required key; that is repairable output, not an outage. */
function isSchemaGenerationMismatch(error: unknown) {
  const candidate = error as GroqErrorLike | undefined
  const message = (candidate?.message ?? '').toLowerCase()
  return (
    candidate?.status === 400 &&
    (message.includes('failed_generation') ||
      message.includes('does not match the expected schema') ||
      message.includes('does not validate with'))
  )
}

function mapProviderError(error: unknown): AnalysisError {
  if (error instanceof AnalysisError) return error
  if (isRateLimit(error)) {
    const retryAfterSeconds = parseRetryAfter(error as GroqErrorLike)
    const message = retryAfterSeconds
      ? `${MESSAGES.rateLimited} Try again in about ${retryAfterSeconds} seconds.`
      : `${MESSAGES.rateLimited} Wait a moment and try again.`
    return new AnalysisError('AI_RATE_LIMITED', message, retryAfterSeconds)
  }
  if (isTimeout(error)) return new AnalysisError('AI_TIMEOUT', MESSAGES.timeout)
  if (isUnauthorized(error)) return new AnalysisError('AI_AUTH_FAILED', MESSAGES.authFailed)
  if (isPermissionDenied(error)) return new AnalysisError('AI_FORBIDDEN', MESSAGES.forbidden)
  return new AnalysisError('AI_UNAVAILABLE', MESSAGES.unavailable)
}

const ERROR_RANK: Partial<Record<ApiErrorCode, number>> = {
  AI_UNAVAILABLE: 1,
  AI_INVALID_OUTPUT: 2,
  AI_TIMEOUT: 3,
  AI_RATE_LIMITED: 4,
}

/** Keeps the most actionable failure across models, so a stale model id cannot mask a rate limit. */
function preferError(current: AnalysisError | null, next: AnalysisError): AnalysisError {
  if (!current) return next
  const currentRank = ERROR_RANK[current.code] ?? 0
  const nextRank = ERROR_RANK[next.code] ?? 0
  if (nextRank > currentRank) return next
  if (nextRank === currentRank && next.retryAfterSeconds && !current.retryAfterSeconds) return next
  return current
}

function logProviderFailure(model: string, stage: 'schema' | 'repair', error: unknown) {
  const candidate = error as GroqErrorLike | undefined
  console.error('[briefready] groq request failed', {
    model,
    stage,
    status: candidate?.status,
    code: candidate?.code,
    name: candidate?.name,
    message: (candidate?.message ?? String(error)).slice(0, 300),
  })
}

function parseOutput(raw: string): AiAnalysisOutput {
  let json: unknown
  try {
    json = JSON.parse(raw)
  } catch {
    throw new AnalysisError('AI_INVALID_OUTPUT', 'Response was not valid JSON.')
  }
  const parsed = aiAnalysisSchema.safeParse(json)
  if (!parsed.success) {
    const issue = parsed.error.issues[0]
    throw new AnalysisError(
      'AI_INVALID_OUTPUT',
      `Schema mismatch at ${issue?.path.join('.') || 'root'}: ${issue?.message ?? 'invalid value'}`,
    )
  }
  return parsed.data
}

type CallOptions = {
  groq: Groq
  model: string
  requestText: string
  timeoutMs: number
  repair?: { previousRaw: string | null; problem: string }
}

async function requestCompletion({ groq, model, requestText, timeoutMs, repair }: CallOptions): Promise<string> {
  const baseUserPrompt = buildAnalysisUserPrompt(requestText)
  const messages: Array<{ role: 'system' | 'user' | 'assistant'; content: string }> = [
    { role: 'system', content: ANALYSIS_SYSTEM_PROMPT },
    { role: 'user', content: baseUserPrompt },
  ]

  if (repair) {
    if (repair.previousRaw) {
      messages.push({ role: 'assistant', content: repair.previousRaw.slice(0, 12_000) })
      messages.push({ role: 'user', content: buildRepairUserPrompt(repair.problem) })
    } else {
      messages[1] = { role: 'user', content: `${baseUserPrompt}\n\n${buildRepairUserPrompt(repair.problem)}` }
    }
  }

  const baseRequest = {
    model,
    messages,
    temperature: 0.1,
    max_completion_tokens: MAX_COMPLETION_TOKENS,
    ...(model.includes('gpt-oss') && !repair ? { reasoning_effort: 'low' as const } : {}),
  }

  const requestOptions = { timeout: timeoutMs, maxRetries: 0 }

  const completion = repair
    ? await groq.chat.completions.create(
        { ...baseRequest, response_format: { type: 'json_object' } },
        requestOptions,
      )
    : await groq.chat.completions.create(
        {
          ...baseRequest,
          response_format: {
            type: 'json_schema',
            json_schema: {
              name: 'client_request_analysis',
              strict: true,
              schema: ANALYSIS_JSON_SCHEMA as unknown as Record<string, unknown>,
            },
          },
        },
        requestOptions,
      )

  const content = completion.choices?.[0]?.message?.content
  if (typeof content !== 'string' || !content.trim()) {
    throw new AnalysisError('AI_INVALID_OUTPUT', 'Response was empty.')
  }
  return content
}

/**
 * Runs the analysis with a strict structured-output pass, a JSON-mode repair pass
 * when the shape is wrong, and fallbacks when a model or parameter is unsupported.
 */
export async function analyzeClientRequest(requestText: string): Promise<AnalysisResult> {
  const apiKey = process.env.GROQ_API_KEY?.trim()
  if (!apiKey) throw new AnalysisError('AI_AUTH_FAILED', MESSAGES.missingKey)

  const groq = new Groq({ apiKey, timeout: REQUEST_TIMEOUT_MS, maxRetries: 0 })
  const promptText = normalizeWhitespace(requestText)
  const deadline = Date.now() + TOTAL_BUDGET_MS
  const remaining = () => deadline - Date.now()
  let bestError: AnalysisError | null = null

  for (const model of MODELS) {
    if (remaining() < 1500) {
      bestError = preferError(bestError, new AnalysisError('AI_TIMEOUT', MESSAGES.timeout))
      break
    }

    let rawOutput: string | null = null
    let repairProblem = 'Invalid JSON output.'

    // Pass 1: strict JSON schema response format.
    try {
      rawOutput = await requestCompletion({
        groq,
        model,
        requestText: promptText,
        timeoutMs: Math.min(REQUEST_TIMEOUT_MS, remaining()),
      })
      const output = parseOutput(rawOutput)
      return buildAnalysisResult(output, requestText, model)
    } catch (error) {
      if (isAuthProblem(error)) {
        logProviderFailure(model, 'schema', error)
        throw mapProviderError(error)
      }
      if (isModelProblem(error)) {
        logProviderFailure(model, 'schema', error)
        bestError = preferError(bestError, new AnalysisError('AI_UNAVAILABLE', MESSAGES.unavailable))
        continue
      }
      if (isRateLimit(error) || isTimeout(error)) {
        logProviderFailure(model, 'schema', error)
        bestError = preferError(bestError, mapProviderError(error))
        // Transport and rate-limit problems are not fixed by a repair pass.
        continue
      }
      if (isSchemaGenerationMismatch(error)) {
        logProviderFailure(model, 'schema', error)
        repairProblem =
          'The previous output did not match the schema (a required key was missing or malformed). Return one complete JSON object with every required key on every item.'
        rawOutput = null
      } else if (isUnsupportedParameter(error)) {
        repairProblem = 'The strict schema response format was rejected; return plain JSON matching the shape.'
      } else if (error instanceof AnalysisError && error.code === 'AI_INVALID_OUTPUT') {
        repairProblem = error.message
      } else {
        logProviderFailure(model, 'schema', error)
        bestError = preferError(bestError, mapProviderError(error))
        continue
      }
    }

    if (remaining() < 1500) {
      bestError = preferError(bestError, new AnalysisError('AI_TIMEOUT', MESSAGES.timeout))
      break
    }

    // Pass 2: JSON object mode with an explicit repair instruction.
    try {
      const repaired = await requestCompletion({
        groq,
        model,
        requestText: promptText,
        timeoutMs: Math.min(REQUEST_TIMEOUT_MS, remaining()),
        repair: { previousRaw: rawOutput, problem: repairProblem },
      })
      const output = parseOutput(repaired)
      return buildAnalysisResult(output, requestText, model)
    } catch (error) {
      if (isAuthProblem(error)) {
        logProviderFailure(model, 'repair', error)
        throw mapProviderError(error)
      }
      logProviderFailure(model, 'repair', error)
      if (isModelProblem(error) || isUnsupportedParameter(error)) {
        bestError = preferError(bestError, new AnalysisError('AI_UNAVAILABLE', MESSAGES.unavailable))
        continue
      }
      bestError = preferError(bestError, mapProviderError(error))
    }
  }

  const finalError = bestError ?? new AnalysisError('AI_UNAVAILABLE', MESSAGES.unavailable)
  // Internal schema paths are useful in logs, not in the message shown to clients.
  if (finalError.code === 'AI_INVALID_OUTPUT') {
    throw new AnalysisError('AI_INVALID_OUTPUT', MESSAGES.invalidOutput)
  }
  throw finalError
}
