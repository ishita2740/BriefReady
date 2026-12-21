import { contentWords, jaccardSimilarity, overlapCoefficient } from '@/lib/ai/text'
import type { Priority } from '@/lib/types'

export type QuestionSeed = {
  rawId?: string | null
  question: string
  reason: string
  priority: Priority
  relatedGapIds: string[]
}

export type QuestionGap = {
  id: string
  kind: 'unclear' | 'missing' | 'conflict'
  title: string
  priority: Priority
  description?: string
  suggestedClarification?: string
  whyItMatters?: string
  resolutionQuestion?: string | null
  question?: string | null
  keywords?: string[]
}

const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 }
const KIND_RANK: Record<QuestionGap['kind'], number> = { conflict: 0, unclear: 1, missing: 2 }

function normalizeQuestion(text: string) {
  return text.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

function isNearDuplicate(
  aText: string,
  aTokens: Set<string>,
  aGaps: string[],
  bText: string,
  bTokens: Set<string>,
  bGaps: string[],
) {
  if (normalizeQuestion(aText) === normalizeQuestion(bText)) return true
  if (aTokens.size === 0 || bTokens.size === 0) return false
  // Distinct gaps (e.g. success criteria vs analytics/tracking) should keep separate questions
  // unless the questions are essentially identical wording.
  const hasBothGaps = aGaps.length > 0 && bGaps.length > 0
  const sharesGap = aGaps.some((id) => bGaps.includes(id))
  const overlap = overlapCoefficient(aTokens, bTokens)
  const jaccard = jaccardSimilarity(aTokens, bTokens)
  if (hasBothGaps && !sharesGap) {
    return jaccard >= 0.78
  }
  if (overlap >= 0.75) return true
  if (jaccard >= 0.55) return true
  return sharesGap && (overlap >= 0.5 || jaccard >= 0.4)
}

function mergeSeed(target: QuestionSeed, incoming: QuestionSeed) {
  const merged = new Set([...target.relatedGapIds, ...incoming.relatedGapIds])
  target.relatedGapIds = [...merged]
  if (PRIORITY_RANK[incoming.priority] < PRIORITY_RANK[target.priority]) target.priority = incoming.priority
  if (!target.reason && incoming.reason) target.reason = incoming.reason
}

function lowerFirst(text: string) {
  return text ? text[0].toLowerCase() + text.slice(1) : text
}

function ensureQuestion(text: string) {
  const trimmed = text.trim()
  if (!trimmed) return ''
  if (trimmed.endsWith('?')) return trimmed
  return `${trimmed.replace(/[.!]+$/, '')}?`
}

function fallbackQuestion(gap: QuestionGap): QuestionSeed | null {
  if (gap.kind === 'conflict') {
    const question = gap.resolutionQuestion?.trim() || gap.question?.trim()
    if (!question) return null
    return {
      question: ensureQuestion(question),
      reason:
        gap.description?.trim() ||
        'Two statements in the request contradict each other, so this must be resolved before building.',
      priority: 'high',
      relatedGapIds: [gap.id],
    }
  }

  if (gap.kind === 'unclear') {
    const preset = gap.question?.trim()
    if (preset) {
      return {
        question: ensureQuestion(preset),
        reason: gap.description?.trim() || 'This requirement is too vague to build from.',
        priority: gap.priority,
        relatedGapIds: [gap.id],
      }
    }
    const clarification = gap.suggestedClarification?.trim() ?? ''
    const question = clarification
      ? clarification.endsWith('?')
        ? clarification
        : `Could you clarify "${gap.title}"? ${clarification}`
      : `Could you clarify what you have in mind for "${gap.title}"?`
    return {
      question,
      reason: gap.description?.trim() || 'This requirement is too vague to build from.',
      priority: gap.priority,
      relatedGapIds: [gap.id],
    }
  }

  const preset = gap.question?.trim()
  const description = gap.description?.trim() ?? ''
  const question = preset
    ? ensureQuestion(preset)
    : description.endsWith('?')
      ? description
      : `Could you tell us your expectations for ${lowerFirst(gap.title)}?`

  return {
    question,
    reason:
      gap.whyItMatters?.trim() ||
      (description.endsWith('?') ? `This decision affects the scope of ${lowerFirst(gap.title)}.` : description) ||
      'This decision is needed before the work can be scoped.',
    priority: gap.priority,
    relatedGapIds: [gap.id],
  }
}

function linkedQuestionForGap(
  gap: QuestionGap,
  questions: QuestionSeed[],
  tokens: Set<string>[],
  gapKinds: Map<string, QuestionGap['kind']>,
): number {
  // Conflicts are resolved by their own resolution question, never by borrowing an unrelated one.
  if (gap.kind === 'conflict') return -1

  const titleTokens = new Set(contentWords(gap.title))
  let bestIndex = -1
  let bestScore = 0

  questions.forEach((question, index) => {
    if (question.relatedGapIds.some((id) => gapKinds.get(id) === 'conflict')) return
    const questionTokens = tokens[index]
    if (questionTokens.size === 0) return

    let score = 0
    if (titleTokens.size > 0) {
      const titleShared = [...titleTokens].filter((token) => questionTokens.has(token)).length
      if (titleShared / titleTokens.size >= 0.5) score = 0.9
    }
    if (score === 0 && gapKeywordMatches(gap, questionTokens, question.question)) {
      score = 0.5
    }

    if (score > bestScore) {
      bestScore = score
      bestIndex = index
    }
  })

  return bestIndex
}

function gapTokensFor(gap: QuestionGap) {
  return new Set([
    ...contentWords(gap.title),
    ...contentWords(gap.description ?? '').slice(0, 10),
    ...contentWords(gap.resolutionQuestion ?? '').slice(0, 10),
  ])
}

function escapeRegex(value: string) {
  return value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

/** Phrase keywords must appear adjacently ("sign off" must not match "single sign-on"). */
function keywordMatchesQuestion(keyword: string, questionTokens: Set<string>, questionText: string) {
  const trimmed = keyword.trim()
  if (!trimmed) return false
  if (/[\s-]/.test(trimmed)) {
    const parts = trimmed.split(/[\s-]+/).filter(Boolean).map(escapeRegex)
    if (parts.length > 1) return new RegExp(`\\b${parts.join('[\\s-]+')}\\b`, 'i').test(questionText)
  }
  return contentWords(trimmed).some((token) => questionTokens.has(token))
}

function gapKeywordMatches(gap: QuestionGap, questionTokens: Set<string>, questionText: string) {
  return (gap.keywords ?? []).some((keyword) => keywordMatchesQuestion(keyword, questionTokens, questionText))
}

/**
 * The model sometimes links one question to several unrelated gaps. When a question
 * claims multiple gaps, keep only the links with lexical support; a single link is
 * trusted as-is.
 */
function sanitizeSeedLinks(seeds: QuestionSeed[], gaps: QuestionGap[]): QuestionSeed[] {
  const gapById = new Map(gaps.map((gap) => [gap.id, gap]))
  const gapTokens = new Map(gaps.map((gap) => [gap.id, gapTokensFor(gap)]))

  return seeds.map((seed) => {
    if (seed.relatedGapIds.length <= 1) return seed
    const questionTokens = new Set(contentWords(seed.question))
    const scored = seed.relatedGapIds
      .map((id) => {
        const gap = gapById.get(id)
        if (!gap) return null
        if (gap.kind === 'conflict') return { id, score: 100 }
        const titleTokens = new Set(contentWords(gap.title))
        const titleHits = [...titleTokens].filter((token) => questionTokens.has(token)).length
        const titleRatio = titleTokens.size > 0 ? titleHits / titleTokens.size : 0
        const tokens = gapTokens.get(id)
        const tokenHits = tokens ? [...tokens].filter((token) => questionTokens.has(token)).length : 0
        const keywordHit = gapKeywordMatches(gap, questionTokens, seed.question)
        const score = titleRatio * 2 + (keywordHit ? 1 : 0) + Math.min(tokenHits * 0.25, 1)
        if (titleHits === 0 && !keywordHit) return null
        return { id, score }
      })
      .filter((entry): entry is { id: string; score: number } => entry !== null)
      .sort((a, b) => b.score - a.score)

    // Keep the strongest single link (plus any conflict links) so one question isn't
    // stretched across unrelated missing decisions like success criteria & analytics.
    const conflictIds = scored.filter((entry) => gapById.get(entry.id)?.kind === 'conflict').map((entry) => entry.id)
    const bestNonConflict = scored.find((entry) => gapById.get(entry.id)?.kind !== 'conflict')
    const kept = [...conflictIds, ...(bestNonConflict ? [bestNonConflict.id] : [])]
    return { ...seed, relatedGapIds: kept }
  })
}

/**
 * Merges near-duplicate questions, links each unresolved gap to the question that
 * covers it, and adds one focused fallback question for any high-value gap that
 * would otherwise go unasked.
 */
export function resolveQuestions(seeds: QuestionSeed[], gaps: QuestionGap[], limit: number): QuestionSeed[] {
  const merged: QuestionSeed[] = []
  const tokenSets: Set<string>[] = []
  const sanitizedSeeds = sanitizeSeedLinks(seeds, gaps)

  for (const seed of sanitizedSeeds) {
    const tokens = new Set(contentWords(seed.question))
    const existingIndex = merged.findIndex((existing, index) =>
      isNearDuplicate(
        existing.question,
        tokenSets[index],
        existing.relatedGapIds,
        seed.question,
        tokens,
        seed.relatedGapIds,
      ),
    )
    if (existingIndex !== -1) {
      mergeSeed(merged[existingIndex], seed)
      continue
    }
    merged.push({ ...seed, relatedGapIds: [...seed.relatedGapIds] })
    tokenSets.push(tokens)
  }

  const orderedGaps = [...gaps].sort(
    (a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority] || KIND_RANK[a.kind] - KIND_RANK[b.kind],
  )
  const gapKinds = new Map(gaps.map((gap) => [gap.id, gap.kind]))

  for (const gap of orderedGaps) {
    if (merged.some((question) => question.relatedGapIds.includes(gap.id))) continue

    // Missing decisions each deserve their own tailored question rather than reusing
    // a loosely related question from another topic.
    if (gap.kind !== 'missing') {
      const linkedIndex = linkedQuestionForGap(gap, merged, tokenSets, gapKinds)
      if (linkedIndex !== -1) {
        merged[linkedIndex].relatedGapIds.push(gap.id)
        continue
      }
    }

    const fallback = fallbackQuestion(gap)
    if (!fallback) continue
    const fallbackTokens = new Set(contentWords(fallback.question))

    const duplicateIndex = merged.findIndex((existing, index) =>
      isNearDuplicate(
        existing.question,
        tokenSets[index],
        existing.relatedGapIds,
        fallback.question,
        fallbackTokens,
        fallback.relatedGapIds,
      ),
    )
    if (duplicateIndex !== -1) {
      mergeSeed(merged[duplicateIndex], fallback)
      continue
    }

    merged.push(fallback)
    tokenSets.push(fallbackTokens)
  }

  return merged
    .map((question, index) => ({ question, index }))
    .sort((a, b) => PRIORITY_RANK[a.question.priority] - PRIORITY_RANK[b.question.priority] || a.index - b.index)
    .slice(0, limit)
    .map((entry) => entry.question)
}
