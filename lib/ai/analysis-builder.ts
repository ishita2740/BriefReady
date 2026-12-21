import {
  assessCommitment,
  detectConflicts,
  detectMissingDecisions,
  detectUnclearSignals,
  findVagueMatch,
  isUnclearSignalCovered,
} from '@/lib/ai/detectors'
import { findEvidenceMatch } from '@/lib/ai/evidence'
import { calculateBuildReadiness } from '@/lib/ai/readiness'
import { resolveQuestions, type QuestionGap, type QuestionSeed } from '@/lib/ai/questions'
import { clauseAt, contentWords, overlapCoefficient, spansOverlap, splitSentences } from '@/lib/ai/text'
import type { AiAnalysisOutput } from '@/lib/ai/schema'
import {
  DELIVERABLE_STATUSES,
  PREREQUISITE_IMPORTANCES,
  PREREQUISITE_STATUSES,
  PRIORITIES,
  REQUIREMENT_CATEGORIES,
  type AnalysisResult,
  type BuildPrerequisite,
  type ClarificationQuestion,
  type Conflict,
  type ConfirmedRequirement,
  type Deliverable,
  type DeliverableStatus,
  type EvidenceIssue,
  type EvidenceQuote,
  type EvidenceStatus,
  type FlaggedFinding,
  type MissingDecision,
  type PrerequisiteImportance,
  type PrerequisiteStatus,
  type Priority,
  type RequirementCategory,
  type Risk,
  type SuggestedRequirement,
  type UnclearRequirement,
} from '@/lib/types'

const LIMITS = {
  title: 140,
  overview: 900,
  description: 700,
  evidence: 600,
  question: 400,
  reason: 400,
  listItem: 260,
  id: 40,
  goals: 8,
  confirmed: 30,
  unclear: 15,
  missing: 15,
  conflicts: 10,
  deliverables: 20,
  questions: 30,
  risks: 10,
  lists: 8,
  relatedIds: 12,
  suggested: 12,
  flagged: 8,
  deterministicMissing: 3,
  prerequisites: 20,
} as const

const CONTROL_CHARS = /[\u0000-\u0008\u000b\u000c\u000e-\u001f\u007f]/g
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9_-]{0,39}$/

const QUOTE_MESSAGES = {
  notFound: 'The supporting quotation could not be found in the original request.',
  approximate: 'The supporting quotation only approximately matches the original request wording.',
  missing: 'No supporting quotation was provided for this finding.',
  insufficient: 'A conflict needs at least two distinct quotations that can both be found in the original request.',
} as const

function clean(value: unknown, max: number): string {
  if (typeof value !== 'string') return ''
  return value.replace(CONTROL_CHARS, ' ').replace(/\s+/g, ' ').trim().slice(0, max)
}

function cleanId(value: unknown): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return ID_PATTERN.test(trimmed) ? trimmed : null
}

function normalizeKey(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
}

function createIdFactory(prefix: string, claimed: Set<string>) {
  let counter = 0
  return (rawId: unknown) => {
    const candidate = cleanId(rawId)
    if (candidate && !claimed.has(candidate)) {
      claimed.add(candidate)
      return candidate
    }
    let id = ''
    do {
      counter += 1
      id = `${prefix}-${counter}`
    } while (claimed.has(id))
    claimed.add(id)
    return id
  }
}

function reserveId(rawId: unknown, claimed: Set<string>) {
  const candidate = cleanId(rawId)
  if (candidate) claimed.add(candidate)
}

function toPriority(value: unknown): Priority {
  return PRIORITIES.includes(value as Priority) ? (value as Priority) : 'medium'
}

function toCategory(value: unknown): RequirementCategory {
  return REQUIREMENT_CATEGORIES.includes(value as RequirementCategory)
    ? (value as RequirementCategory)
    : 'other'
}

function toDeliverableStatus(value: unknown): DeliverableStatus {
  return DELIVERABLE_STATUSES.includes(value as DeliverableStatus) ? (value as DeliverableStatus) : 'proposed'
}

function toPrerequisiteStatus(value: unknown): PrerequisiteStatus {
  return PREREQUISITE_STATUSES.includes(value as PrerequisiteStatus)
    ? (value as PrerequisiteStatus)
    : 'missing'
}

function toPrerequisiteImportance(value: unknown): PrerequisiteImportance {
  return PREREQUISITE_IMPORTANCES.includes(value as PrerequisiteImportance)
    ? (value as PrerequisiteImportance)
    : 'important'
}

function filterIds(value: unknown, allowed: Set<string>): string[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const result: string[] = []
  for (const entry of value) {
    if (typeof entry !== 'string') continue
    const id = entry.trim()
    if (!allowed.has(id) || seen.has(id)) continue
    seen.add(id)
    result.push(id)
    if (result.length >= LIMITS.relatedIds) break
  }
  return result
}

function uniqueStrings(value: unknown, max: number, limit: number): string[] {
  if (!Array.isArray(value)) return []
  const seen = new Set<string>()
  const result: string[] = []
  for (const entry of value) {
    const text = clean(entry, limit)
    const key = normalizeKey(text)
    if (!text || seen.has(key)) continue
    seen.add(key)
    result.push(text)
    if (result.length >= max) break
  }
  return result
}

type QuoteCheck = {
  quote: EvidenceQuote | null
  issue: EvidenceIssue | null
  proposedQuote: string | null
  /** True when a quotation was supplied but could not be verified verbatim. */
  failed: boolean
}

/**
 * Verifies a model-supplied quotation against the original request. Only literal
 * (exact or punctuation-insensitive) matches are accepted as evidence; approximate
 * paraphrases are flagged instead.
 */
function verifyQuote(rawQuote: unknown, source: string): QuoteCheck {
  const proposed = clean(rawQuote, LIMITS.evidence)
  if (!proposed) {
    return {
      quote: null,
      issue: { code: 'quote-missing', message: QUOTE_MESSAGES.missing, proposedQuote: null },
      proposedQuote: null,
      failed: false,
    }
  }

  const match = findEvidenceMatch(proposed, source)
  if (!match) {
    return {
      quote: null,
      issue: { code: 'quote-not-found', message: QUOTE_MESSAGES.notFound, proposedQuote: proposed },
      proposedQuote: proposed,
      failed: true,
    }
  }
  if (match.kind === 'fuzzy') {
    return {
      quote: null,
      issue: { code: 'quote-approximate', message: QUOTE_MESSAGES.approximate, proposedQuote: proposed },
      proposedQuote: proposed,
      failed: true,
    }
  }

  return {
    quote: {
      text: source.slice(match.start, match.end),
      verified: true,
      start: match.start,
      end: match.end,
      match: match.kind,
    },
    issue: null,
    proposedQuote: proposed,
    failed: false,
  }
}

/** Trims a verified quote to the clause around a specific anchor word, keeping original offsets. */
function narrowEvidence(source: string, quote: EvidenceQuote, anchor: string | null): EvidenceQuote {
  if (!anchor || quote.start === null || quote.end === null) return quote
  const index = quote.text.toLowerCase().indexOf(anchor.toLowerCase())
  if (index === -1) return quote
  const absStart = quote.start + index
  const absEnd = absStart + anchor.length
  const sentence = splitSentences(source).find((item) => absStart >= item.start && absStart < item.end)
  if (!sentence) return quote
  const span = clauseAt(source, sentence, absStart, absEnd)
  const text = source.slice(span.start, span.end)
  if (!text.trim()) return quote
  const match = findEvidenceMatch(text, source)
  return {
    text,
    verified: true,
    start: span.start,
    end: span.end,
    match: match?.kind ?? 'exact',
  }
}

function contextualQuestion(kind: 'hedged' | 'conditional' | 'question', title: string, fallback: string) {
  const quoted = title.trim()
  if (!quoted) return fallback
  if (kind === 'hedged') return `Should "${quoted}" be included in the first release, or is it optional?`
  if (kind === 'conditional') return `Is "${quoted}" part of the first release, or should it wait for a later phase?`
  return `You asked whether "${quoted}" is needed — should it be included in the first release?`
}

const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 }

type UnclearDraft = {
  rawId?: string | null
  title: string
  description: string
  suggestedClarification: string
  priority: Priority
  evidence: EvidenceQuote | null
  evidenceStatus: EvidenceStatus
  evidenceIssue: EvidenceIssue | null
  presetQuestion?: string | null
}

/**
 * Turns raw model output into a trustworthy analysis:
 * - confirmed requirements only survive with a verbatim quotation from the original request;
 * - inferred or tentative items are demoted or flagged, never presented as confirmed;
 * - deterministic detectors add vague/hedged gaps, missing decisions and contradictions the
 *   model may have missed;
 * - every quote is verified against the original request;
 * - client questions are deduplicated and matched to the gaps they resolve.
 */
export function buildAnalysisResult(
  output: AiAnalysisOutput,
  originalRequest: string,
  model: string,
): AnalysisResult {
  const claimedIds = new Set<string>()
  const nextConfirmedId = createIdFactory('cr', claimedIds)
  const nextUnclearId = createIdFactory('ur', claimedIds)
  const nextMissingId = createIdFactory('md', claimedIds)
  const nextConflictId = createIdFactory('cf', claimedIds)
  const nextDeliverableId = createIdFactory('dl', claimedIds)
  const nextQuestionId = createIdFactory('q', claimedIds)
  const nextRiskId = createIdFactory('rk', claimedIds)
  const nextPrereqId = createIdFactory('bp', claimedIds)
  const nextSuggestedId = createIdFactory('sg', claimedIds)
  const nextFlaggedId = createIdFactory('ff', claimedIds)

  let unverifiedEvidenceCount = 0

  const confirmedRequirements: ConfirmedRequirement[] = []
  const confirmedTitles = new Set<string>()
  const reservedUnclearKeys = new Set<string>()
  const pendingUnclear: UnclearDraft[] = []
  const suggestedDrafts: Array<Omit<SuggestedRequirement, 'id'>> = []
  const suggestedTitles = new Set<string>()

  for (const raw of output.confirmedRequirements ?? []) {
    if (confirmedRequirements.length >= LIMITS.confirmed) break
    const title = clean(raw.title, LIMITS.title)
    const description = clean(raw.description, LIMITS.description)
    if (!title) {
      reserveId(raw.id, claimedIds)
      continue
    }
    const key = normalizeKey(title)
    if (confirmedTitles.has(key)) {
      reserveId(raw.id, claimedIds)
      continue
    }

    const category = toCategory(raw.category)
    const priority = toPriority(raw.priority)
    const check = verifyQuote(raw.evidence, originalRequest)

    if (!check.quote) {
      if (check.failed) unverifiedEvidenceCount += 1
      reserveId(raw.id, claimedIds)
      if (suggestedTitles.has(key) || suggestedDrafts.some((item) => normalizeKey(item.title) === key)) continue
      if (suggestedDrafts.length >= LIMITS.suggested) continue
      suggestedTitles.add(key)
      suggestedDrafts.push({
        title,
        description,
        category,
        priority,
        issue: check.issue ?? {
          code: 'quote-missing',
          message: QUOTE_MESSAGES.missing,
          proposedQuote: null,
        },
        proposedQuote: check.proposedQuote,
      })
      continue
    }

    const quote = check.quote
    const assessment = assessCommitment(quote.text)
    if (assessment) {
      reserveId(raw.id, claimedIds)
      if (!confirmedTitles.has(key) && !reservedUnclearKeys.has(key)) {
        const draft: UnclearDraft = {
          title,
          description: description || assessment.description,
          suggestedClarification: assessment.clarification,
          priority,
          evidence: narrowEvidence(originalRequest, quote, assessment.kind === 'question' ? null : assessment.phrase),
          evidenceStatus: 'verified',
          evidenceIssue: null,
          presetQuestion: contextualQuestion(assessment.kind, title, assessment.question),
        }
        pendingUnclear.push(draft)
        reservedUnclearKeys.add(key)
      }
      continue
    }

    const vague = findVagueMatch(title) ?? (category === 'non-functional' ? findVagueMatch(quote.text) : null)
    if (vague) {
      reserveId(raw.id, claimedIds)
      if (!confirmedTitles.has(key) && !reservedUnclearKeys.has(key)) {
        pendingUnclear.push({
          title,
          description: description || vague.rule.description(vague.term),
          suggestedClarification: vague.rule.clarification(vague.term),
          priority,
          evidence: narrowEvidence(originalRequest, quote, vague.term),
          evidenceStatus: 'verified',
          evidenceIssue: null,
          presetQuestion: vague.rule.question(vague.term),
        })
        reservedUnclearKeys.add(key)
      }
      continue
    }

    confirmedTitles.add(key)
    confirmedRequirements.push({
      id: nextConfirmedId(raw.id),
      title,
      description,
      category,
      priority,
      evidence: quote,
    })
  }

  const modelUnclearDrafts: UnclearDraft[] = []
  for (const raw of output.unclearRequirements ?? []) {
    if (modelUnclearDrafts.length >= LIMITS.unclear) break
    const title = clean(raw.title, LIMITS.title)
    const description = clean(raw.description, LIMITS.description)
    if (!title) {
      reserveId(raw.id, claimedIds)
      continue
    }
    const key = normalizeKey(title)
    if (confirmedTitles.has(key) || reservedUnclearKeys.has(key)) {
      reserveId(raw.id, claimedIds)
      continue
    }

    const check = verifyQuote(raw.evidence, originalRequest)
    if (check.failed) unverifiedEvidenceCount += 1
    const status: EvidenceStatus = check.quote
      ? 'verified'
      : check.issue?.code === 'quote-missing'
        ? 'missing'
        : 'unverified'

    modelUnclearDrafts.push({
      rawId: raw.id,
      title,
      description,
      suggestedClarification: clean(raw.suggestedClarification, LIMITS.question),
      priority: toPriority(raw.priority),
      evidence: check.quote,
      evidenceStatus: status,
      evidenceIssue: check.quote ? null : check.issue,
    })
    reservedUnclearKeys.add(key)
  }

  const unclearRequirements: UnclearRequirement[] = []
  const presetQuestions = new Map<string, { question: string; keywords?: string[] }>()
  const unclearKeys = new Set<string>(reservedUnclearKeys)

  // Model items keep their original ids so question/risk references stay attached;
  // demoted items take fresh ids afterwards.
  for (const draft of [...modelUnclearDrafts, ...pendingUnclear]) {
    if (unclearRequirements.length >= LIMITS.unclear) break
    const id = nextUnclearId(draft.rawId ?? null)
    unclearRequirements.push({
      id,
      title: draft.title,
      description: draft.description,
      suggestedClarification: draft.suggestedClarification,
      priority: draft.priority,
      evidence: draft.evidence,
      evidenceStatus: draft.evidenceStatus,
      evidenceIssue: draft.evidenceIssue,
    })
    if (draft.presetQuestion) presetQuestions.set(id, { question: draft.presetQuestion })
  }

  for (const signal of detectUnclearSignals(originalRequest)) {
    if (unclearRequirements.length >= LIMITS.unclear) break
    const key = normalizeKey(signal.title)
    if (confirmedTitles.has(key) || unclearKeys.has(key)) continue
    const coveredBy = unclearRequirements.map((item) => ({
      title: item.title,
      description: [item.description, item.evidence?.text].filter(Boolean).join(' '),
    }))
    if (isUnclearSignalCovered(signal, coveredBy)) continue

    const evidenceText = originalRequest.slice(signal.span.start, signal.span.end)
    if (!evidenceText.trim()) continue
    const id = nextUnclearId(null)
    unclearRequirements.push({
      id,
      title: signal.title,
      description: signal.description,
      suggestedClarification: signal.suggestedClarification,
      priority: signal.priority,
      evidence: {
        text: evidenceText,
        verified: true,
        start: signal.span.start,
        end: signal.span.end,
        match: 'exact',
      },
      evidenceStatus: 'verified',
      evidenceIssue: null,
    })
    presetQuestions.set(id, { question: signal.question })
    unclearKeys.add(key)
  }

  const suggestedRequirements: SuggestedRequirement[] = suggestedDrafts
    .filter((item) => {
      const key = normalizeKey(item.title)
      return !confirmedTitles.has(key) && !unclearKeys.has(key)
    })
    .slice(0, LIMITS.suggested)
    .map((item) => ({ ...item, id: nextSuggestedId(null) }))

  const missingDecisions: MissingDecision[] = []
  const missingTitles = new Set<string>()
  // Only findings grounded in the message count as covering a decision topic; an
  // unverified suggestion must not suppress a missing-decision check.
  const topicFindings: Array<{ title: string; description?: string }> = [
    ...confirmedRequirements.map((item) => ({ title: item.title, description: item.description })),
    ...unclearRequirements
      .filter((item) => item.evidenceStatus !== 'unverified' && item.evidenceStatus !== 'missing')
      .map((item) => ({ title: item.title, description: item.description })),
  ]

  for (const raw of output.missingDecisions ?? []) {
    if (missingDecisions.length >= LIMITS.missing) break
    const title = clean(raw.title, LIMITS.title)
    const description = clean(raw.description, LIMITS.description)
    if (!title) {
      reserveId(raw.id, claimedIds)
      continue
    }
    const key = normalizeKey(title)
    if (
      missingTitles.has(key) ||
      confirmedTitles.has(key) ||
      reservedUnclearKeys.has(key)
    ) {
      reserveId(raw.id, claimedIds)
      continue
    }
    const titleTokens = new Set(contentWords(title))
    const duplicatesUnclear = unclearRequirements.some((item) => {
      if (item.evidenceStatus !== 'verified') return false
      const itemTokens = new Set(contentWords(item.title))
      return titleTokens.size > 0 && itemTokens.size > 0 && overlapCoefficient(titleTokens, itemTokens) >= 0.45
    })
    const duplicatesMissing = missingDecisions.some((item) => {
      const itemTokens = new Set(contentWords(item.title))
      return titleTokens.size > 0 && itemTokens.size > 0 && overlapCoefficient(titleTokens, itemTokens) >= 0.45
    })
    if (duplicatesUnclear || duplicatesMissing) {
      reserveId(raw.id, claimedIds)
      continue
    }
    missingTitles.add(key)
    missingDecisions.push({
      id: nextMissingId(raw.id),
      title,
      description,
      whyItMatters: clean(raw.whyItMatters, LIMITS.description),
      priority: toPriority(raw.priority),
    })
  }

  const detectedMissing = detectMissingDecisions(
    originalRequest,
    [...topicFindings, ...missingDecisions.map((item) => ({ title: item.title, description: item.description }))],
    LIMITS.deterministicMissing,
  )
  for (const signal of detectedMissing) {
    if (missingDecisions.length >= LIMITS.missing) break
    const key = normalizeKey(signal.title)
    if (
      missingTitles.has(key) ||
      confirmedTitles.has(key) ||
      reservedUnclearKeys.has(key)
    ) {
      continue
    }
    missingTitles.add(key)
    const id = nextMissingId(null)
    missingDecisions.push({
      id,
      title: signal.title,
      description: signal.description,
      whyItMatters: signal.whyItMatters,
      priority: signal.priority,
    })
    presetQuestions.set(id, { question: signal.question, keywords: signal.keywords })
  }

  const conflicts: Conflict[] = []
  const flaggedFindings: FlaggedFinding[] = []
  const conflictTitles = new Set<string>()

  for (const raw of output.conflicts ?? []) {
    if (conflicts.length >= LIMITS.conflicts) break
    const title = clean(raw.title, LIMITS.title)
    const description = clean(raw.description, LIMITS.description)
    if (!title) {
      reserveId(raw.id, claimedIds)
      continue
    }
    const key = normalizeKey(title)
    if (conflictTitles.has(key)) {
      reserveId(raw.id, claimedIds)
      continue
    }

    const verifiedQuotes: EvidenceQuote[] = []
    const proposedQuotes: string[] = []
    const seenSpans = new Set<string>()
    let firstIssue: EvidenceIssue | null = null

    for (const rawQuote of raw.evidenceQuotes ?? []) {
      const check = verifyQuote(rawQuote, originalRequest)
      if (check.proposedQuote) proposedQuotes.push(check.proposedQuote)
      if (check.failed) unverifiedEvidenceCount += 1
      if (!check.quote) {
        if (!firstIssue) firstIssue = check.issue
        continue
      }
      const spanKey = `${check.quote.start}:${check.quote.end}`
      if (seenSpans.has(spanKey)) continue
      seenSpans.add(spanKey)
      verifiedQuotes.push(check.quote)
    }

    const hasDisjointPair = verifiedQuotes.some((a, index) =>
      verifiedQuotes.some((b, other) => other > index && !spansOverlap(a, b)),
    )

    if (verifiedQuotes.length < 2 || !hasDisjointPair) {
      conflictTitles.add(key)
      reserveId(raw.id, claimedIds)
      if (flaggedFindings.length < LIMITS.flagged) {
        flaggedFindings.push({
          id: nextFlaggedId(null),
          kind: 'conflict',
          title,
          description,
          priority: 'high',
          issue: firstIssue ?? {
            code: 'quote-insufficient',
            message: QUOTE_MESSAGES.insufficient,
            proposedQuote: proposedQuotes[0] ?? null,
          },
          proposedQuotes: proposedQuotes.slice(0, 4),
        })
      }
      continue
    }

    conflictTitles.add(key)
    conflicts.push({
      id: nextConflictId(raw.id),
      title,
      description,
      quotes: verifiedQuotes.slice(0, 4),
      resolutionQuestion: clean(raw.resolutionQuestion, LIMITS.question) || null,
    })
  }

  const existingConflicts = conflicts.map((item) => ({
    title: item.title,
    description: item.description,
    quotes: item.quotes,
  }))
  for (const signal of detectConflicts(originalRequest, existingConflicts)) {
    if (conflicts.length >= LIMITS.conflicts) break
    const key = normalizeKey(signal.title)
    if (conflictTitles.has(key)) continue
    const leftText = originalRequest.slice(signal.leftSpan.start, signal.leftSpan.end)
    const rightText = originalRequest.slice(signal.rightSpan.start, signal.rightSpan.end)
    if (!leftText.trim() || !rightText.trim()) continue

    conflictTitles.add(key)
    const conflict: Conflict = {
      id: nextConflictId(null),
      title: signal.title,
      description: signal.description,
      quotes: [
        { text: leftText, verified: true, start: signal.leftSpan.start, end: signal.leftSpan.end, match: 'exact' },
        { text: rightText, verified: true, start: signal.rightSpan.start, end: signal.rightSpan.end, match: 'exact' },
      ],
      resolutionQuestion: signal.resolutionQuestion,
    }
    conflicts.push(conflict)
    existingConflicts.push({ title: conflict.title, description: conflict.description, quotes: conflict.quotes })
  }

  const confirmedIdSet = new Set(confirmedRequirements.map((item) => item.id))
  const gapIdSet = new Set<string>([
    ...unclearRequirements.map((item) => item.id),
    ...missingDecisions.map((item) => item.id),
    ...conflicts.map((item) => item.id),
  ])

  const deliverables: Deliverable[] = []
  const deliverableTitles = new Set<string>()
  for (const raw of output.deliverables ?? []) {
    if (deliverables.length >= LIMITS.deliverables) break
    const title = clean(raw.title, LIMITS.title)
    if (!title) continue
    const key = normalizeKey(title)
    if (deliverableTitles.has(key)) continue

    let status = toDeliverableStatus(raw.status)
    const sourceRequirementIds = filterIds(raw.sourceRequirementIds, confirmedIdSet)
    if (status === 'confirmed' && sourceRequirementIds.length === 0) status = 'proposed'

    deliverableTitles.add(key)
    deliverables.push({
      id: nextDeliverableId(raw.id),
      title,
      description: clean(raw.description, LIMITS.description),
      status,
      sourceRequirementIds,
    })
  }

  const sortedQuestions = [...(output.clarificationQuestions ?? [])].sort(
    (a, b) => PRIORITY_RANK[toPriority(a.priority)] - PRIORITY_RANK[toPriority(b.priority)],
  )
  const questionSeeds: QuestionSeed[] = []
  for (const raw of sortedQuestions) {
    const question = clean(raw.question, LIMITS.question)
    if (!question) continue
    questionSeeds.push({
      rawId: raw.id,
      question,
      reason: clean(raw.reason, LIMITS.reason),
      priority: toPriority(raw.priority),
      relatedGapIds: filterIds(raw.relatedGapIds, gapIdSet),
    })
  }

  const gaps: QuestionGap[] = [
    ...conflicts.map((item) => ({
      id: item.id,
      kind: 'conflict' as const,
      title: item.title,
      priority: 'high' as const,
      description: item.description,
      resolutionQuestion: item.resolutionQuestion,
      question: null,
    })),
    ...unclearRequirements.map((item) => ({
      id: item.id,
      kind: 'unclear' as const,
      title: item.title,
      priority: item.priority,
      description: item.description,
      suggestedClarification: item.suggestedClarification,
      question: presetQuestions.get(item.id)?.question ?? null,
      keywords: presetQuestions.get(item.id)?.keywords,
    })),
    ...missingDecisions.map((item) => ({
      id: item.id,
      kind: 'missing' as const,
      title: item.title,
      priority: item.priority,
      description: item.description,
      whyItMatters: item.whyItMatters,
      question: presetQuestions.get(item.id)?.question ?? null,
      keywords: presetQuestions.get(item.id)?.keywords,
    })),
  ]

  const resolvedQuestions = resolveQuestions(questionSeeds, gaps, LIMITS.questions)
  const clarificationQuestions: ClarificationQuestion[] = resolvedQuestions.map((seed) => ({
    id: nextQuestionId(seed.rawId ?? null),
    question: seed.question,
    reason: seed.reason,
    priority: seed.priority,
    relatedGapIds: seed.relatedGapIds,
  }))

  const risks: Risk[] = []
  const riskTitles = new Set<string>()
  for (const raw of output.risks ?? []) {
    if (risks.length >= LIMITS.risks) break
    const title = clean(raw.title, LIMITS.title)
    if (!title) continue
    const key = normalizeKey(title)
    if (riskTitles.has(key)) continue
    riskTitles.add(key)

    risks.push({
      id: nextRiskId(raw.id),
      title,
      description: clean(raw.description, LIMITS.description),
      relatedGapIds: filterIds(raw.relatedGapIds, gapIdSet),
    })
  }

  const projectTitle = clean(output.projectTitle, 120) || 'Untitled client request'
  const projectOverview = clean(output.projectOverview, LIMITS.overview)

  // Verify prerequisite evidence against originalRequest so ungrounded claims never inflate readiness.
  const prerequisites: BuildPrerequisite[] = []
  const prereqNames = new Set<string>()
  for (const raw of output.buildPrerequisites ?? []) {
    if (prerequisites.length >= LIMITS.prerequisites) break
    const name = clean(raw.name, LIMITS.title)
    if (!name) continue
    const key = normalizeKey(name)
    if (prereqNames.has(key)) continue
    prereqNames.add(key)

    let status = toPrerequisiteStatus(raw.status)
    const importance = toPrerequisiteImportance(raw.importance)
    let reason = clean(raw.reason, LIMITS.description)
    const description = clean(raw.description, LIMITS.description)
    let recommendedAction = clean(raw.recommendedAction, LIMITS.description)
    let evidence: EvidenceQuote | null = null

    if (status === 'confirmed' || status === 'partially_defined') {
      const check = verifyQuote(raw.evidence, originalRequest)
      if (check.quote) {
        evidence = check.quote
        // Hedged or vague quotes cannot qualify as fully confirmed prerequisites.
        if (status === 'confirmed' && (assessCommitment(check.quote.text) || findVagueMatch(check.quote.text))) {
          status = 'partially_defined'
          reason = reason || 'Mentioned with vague or tentative wording; clarification is required.'
          if (!recommendedAction || /^none\b/i.test(recommendedAction)) {
            recommendedAction = `Clarify exact expectations for ${name.toLowerCase()}.`
          }
        }
      } else {
        if (check.failed) unverifiedEvidenceCount += 1
        if (status === 'confirmed') {
          status = 'missing'
          reason = 'Marked confirmed by analysis without verifiable client wording.'
          if (!recommendedAction || /^none\b/i.test(recommendedAction)) {
            recommendedAction = `Confirm ${name.toLowerCase()} directly with the client.`
          }
        }
      }
    }

    prerequisites.push({
      id: nextPrereqId(raw.id),
      name,
      description,
      status,
      importance,
      reason,
      evidence,
      recommendedAction:
        status === 'confirmed'
          ? recommendedAction || 'Confirmed by client.'
          : recommendedAction || `Clarify ${name.toLowerCase()} with the client.`,
    })
  }

  const buildReadiness = calculateBuildReadiness(prerequisites)

  return {
    projectTitle,
    projectOverview,
    originalRequest,
    projectGoals: uniqueStrings(output.projectGoals, LIMITS.goals, LIMITS.listItem),
    confirmedRequirements,
    unclearRequirements,
    missingDecisions,
    conflicts,
    deliverables,
    clarificationQuestions,
    risks,
    assumptionsToAvoid: uniqueStrings(output.assumptionsToAvoid, LIMITS.lists, LIMITS.listItem),
    nextSteps: uniqueStrings(output.nextSteps, LIMITS.lists, LIMITS.listItem),
    suggestedRequirements,
    flaggedFindings,
    buildReadiness,
    analyzedAt: new Date().toISOString(),
    model,
    unverifiedEvidenceCount,
  }
}
