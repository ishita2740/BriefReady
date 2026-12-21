import { localStore } from '@/lib/client/local-store'
import type {
  AnalysisResult,
  ApiErrorCode,
  BriefRecord,
  BriefSummary,
  ChecklistItem,
  EditedBrief,
  QuestionItem,
  StorageMode,
} from '@/lib/types'

export class ApiCallError extends Error {
  code: ApiErrorCode
  status: number

  constructor(code: ApiErrorCode, message: string, status: number) {
    super(message)
    this.name = 'ApiCallError'
    this.code = code
    this.status = status
  }
}

type ApiSuccess = { ok: true; [key: string]: unknown }

function fallbackStatusMessage(status: number): string {
  if (status === 401) return 'Authentication failed (401). Please check your server API key configuration.'
  if (status === 403) return 'Access was denied (403). You do not have permission to complete this request.'
  if (status === 422) return 'The analysis service returned an unexpected response format. Please try again.'
  if (status === 429) return 'Rate limit exceeded (429). Please wait a moment and try again.'
  if (status >= 500) return 'The server encountered an error while processing your request. Please try again shortly.'
  return 'Something went wrong. Please try again.'
}

async function apiFetch<T extends ApiSuccess>(input: string, init?: RequestInit): Promise<T> {
  let response: Response
  try {
    response = await fetch(input, {
      ...init,
      headers: { 'Content-Type': 'application/json', ...(init?.headers ?? {}) },
      cache: 'no-store',
    })
  } catch {
    throw new ApiCallError(
      'NETWORK_ERROR',
      'Could not reach the server. Check your internet connection and confirm the app is running, then try again.',
      0,
    )
  }

  let payload: unknown = null
  try {
    payload = await response.json()
  } catch {
    payload = null
  }

  if (!response.ok || !payload || (payload as { ok?: boolean }).ok !== true) {
    const failure = payload as { error?: { code?: ApiErrorCode; message?: string } } | null
    const fallbackCode: ApiErrorCode =
      response.status === 401
        ? 'AI_AUTH_FAILED'
        : response.status === 403
          ? 'FORBIDDEN'
          : response.status === 429
            ? 'RATE_LIMITED'
            : response.status === 422
              ? 'AI_INVALID_OUTPUT'
              : 'INTERNAL_ERROR'
    throw new ApiCallError(
      failure?.error?.code ?? fallbackCode,
      failure?.error?.message ?? fallbackStatusMessage(response.status),
      response.status,
    )
  }

  return payload as T
}

export async function analyzeRequest(requestText: string): Promise<AnalysisResult> {
  const data = await apiFetch<ApiSuccess & { analysis: AnalysisResult }>('/api/analyze', {
    method: 'POST',
    body: JSON.stringify({ requestText }),
  })
  return data.analysis
}

export async function createBriefRecord(input: {
  originalRequest: string
  analysis: AnalysisResult
}): Promise<{ brief: BriefRecord; mode: StorageMode }> {
  try {
    const data = await apiFetch<ApiSuccess & { brief: BriefRecord }>('/api/briefs', {
      method: 'POST',
      body: JSON.stringify(input),
    })
    return { brief: data.brief, mode: 'database' }
  } catch (error) {
    if (error instanceof ApiCallError && error.code === 'STORAGE_UNAVAILABLE') {
      return { brief: localStore.create(input), mode: 'browser' }
    }
    throw error
  }
}

export async function listBriefRecords(): Promise<{ briefs: BriefSummary[]; mode: StorageMode }> {
  try {
    const data = await apiFetch<ApiSuccess & { briefs: BriefSummary[] }>('/api/briefs')
    return { briefs: data.briefs, mode: 'database' }
  } catch (error) {
    if (error instanceof ApiCallError && error.code === 'STORAGE_UNAVAILABLE') {
      return { briefs: localStore.list(), mode: 'browser' }
    }
    throw error
  }
}

export async function loadBriefRecord(id: string): Promise<{ brief: BriefRecord; mode: StorageMode }> {
  try {
    const data = await apiFetch<ApiSuccess & { brief: BriefRecord }>(`/api/briefs/${encodeURIComponent(id)}`)
    return { brief: data.brief, mode: 'database' }
  } catch (error) {
    if (error instanceof ApiCallError && (error.code === 'STORAGE_UNAVAILABLE' || error.code === 'NOT_FOUND')) {
      // A brief created while the database was unavailable lives only in this browser.
      const brief = localStore.get(id)
      if (brief) return { brief, mode: 'browser' }
      if (error.code === 'NOT_FOUND') throw error
      throw new ApiCallError('NOT_FOUND', 'We could not find that brief.', 404)
    }
    throw error
  }
}

export async function updateBriefRecord(
  id: string,
  mode: StorageMode,
  patch: { title?: string; editedBrief?: { sections: EditedBrief['sections'] } },
): Promise<{ updatedAt: string }> {
  if (mode === 'browser') {
    const result = localStore.update(id, patch)
    if (!result) throw new ApiCallError('NOT_FOUND', 'We could not find that brief.', 404)
    return result
  }
  const body = JSON.stringify(patch)
  const data = await apiFetch<ApiSuccess & { updatedAt: string }>(`/api/briefs/${encodeURIComponent(id)}`, {
    method: 'PATCH',
    body,
    // Browsers cap keepalive bodies at 64 KB, so only small edits outlive the page.
    keepalive: body.length < 60_000,
  })
  return { updatedAt: data.updatedAt }
}

export async function deleteBriefRecord(id: string, mode: StorageMode): Promise<void> {
  if (mode === 'browser') {
    if (!localStore.remove(id)) throw new ApiCallError('NOT_FOUND', 'We could not find that brief.', 404)
    return
  }
  await apiFetch(`/api/briefs/${encodeURIComponent(id)}`, { method: 'DELETE' })
}

export async function saveChecklistItems(
  id: string,
  mode: StorageMode,
  items: ChecklistItem[],
): Promise<ChecklistItem[]> {
  if (mode === 'browser') {
    const saved = localStore.saveChecklist(id, items)
    if (!saved) throw new ApiCallError('NOT_FOUND', 'We could not find that brief.', 404)
    return saved
  }
  const data = await apiFetch<ApiSuccess & { items: ChecklistItem[] }>(
    `/api/briefs/${encodeURIComponent(id)}/checklist`,
    { method: 'PATCH', body: JSON.stringify({ items }), keepalive: true },
  )
  return data.items
}

export async function saveQuestionItems(
  id: string,
  mode: StorageMode,
  items: QuestionItem[],
): Promise<QuestionItem[]> {
  if (mode === 'browser') {
    const saved = localStore.saveQuestions(id, items)
    if (!saved) throw new ApiCallError('NOT_FOUND', 'We could not find that brief.', 404)
    return saved
  }
  const data = await apiFetch<ApiSuccess & { items: QuestionItem[] }>(
    `/api/briefs/${encodeURIComponent(id)}/questions`,
    { method: 'PATCH', body: JSON.stringify({ items }), keepalive: true },
  )
  return data.items
}

export function errorMessage(error: unknown) {
  if (error instanceof ApiCallError) return error.message
  if (error instanceof Error) return error.message
  return 'Something went wrong. Please try again.'
}
