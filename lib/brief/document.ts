import { makeId } from '@/lib/brief/builder'
import {
  PRIORITY_LABELS,
  type AnalysisResult,
  type BriefRecord,
  type BriefSection,
  type Priority,
  type QuestionItem,
} from '@/lib/types'

export const DOC_SECTION_PREFIX = 'briefready-doc-v1'
const MAX_CHUNK_CHARS = 18_000
const PRIORITY_ORDER: Priority[] = ['high', 'medium', 'low']

export type DocConfirmedRequirement = {
  id: string
  title: string
  description: string
  quote: string
  verified: boolean
}

export type DocUnclearRequirement = {
  id: string
  title: string
  whatNeedsClarification: string
  suggestedClarification: string
  priority: Priority
}

export type DocMissingDecision = {
  id: string
  title: string
  description: string
  whyItMatters: string
  priority: Priority
  suggestedQuestion: string
}

export type DocTimelineStatus = 'confirmed' | 'pending' | 'proposed'

export type DocMilestone = {
  id: string
  title: string
  timing: string
  status: DocTimelineStatus
  notes: string
}

export type DocDeliverableStatus = 'confirmed' | 'proposed' | 'pending'

export type DocDeliverable = {
  id: string
  title: string
  description: string
  sourceOrReason: string
  status: DocDeliverableStatus
}

export type DocDependencyStatus = 'available' | 'pending' | 'tbc'

export type DocDependency = {
  id: string
  name: string
  description: string
  responsibleParty: string
  status: DocDependencyStatus
}

export type ProjectBriefDoc = {
  schemaVersion: 1
  docVersion: number
  clientName: string
  overview: {
    whatToBuild: string
    primaryObjective: string
    intendedOutcome: string
  }
  scope: {
    confirmed: DocConfirmedRequirement[]
    unclear: DocUnclearRequirement[]
    missing: DocMissingDecision[]
  }
  timeline: {
    clientDeadline: string
    milestones: DocMilestone[]
  }
  deliverables: {
    confirmed: DocDeliverable[]
    proposed: DocDeliverable[]
  }
  dependencies: DocDependency[]
}

export type PendingDecisionRow = {
  id: string
  source: 'missing' | 'unclear'
  title: string
  whyItMatters: string
  suggestedQuestion: string
  priority: Priority
}

const DEPENDENCY_KEYWORDS =
  /\b(logo|logos|brand|branding|image|images|photo|photos|asset|assets|content|copy|text|domain|hosting|server|api|credential|credentials|key|keys|access|account|login|existing|system|third[- ]party|integration|stripe|shopify|cms|database|analytics|design|figma|style guide)\b/i

function cleanSentence(text: string): string {
  return text.replace(/\s+/g, ' ').trim()
}

function findLinkedQuestion(
  gapId: string,
  questions: Array<{ question: string; relatedGapIds: string[] }>,
  fallback: string,
): string {
  const match = questions.find((q) => q.relatedGapIds.includes(gapId))
  return match?.question?.trim() || fallback.trim()
}

/**
 * Builds the structured 7-section Project Brief strictly from the real analysis result.
 * Never fabricates confirmed facts, dates, or resources.
 */
export function buildProjectBriefDoc(
  analysis: AnalysisResult,
  questions: Array<{ question: string; relatedGapIds: string[] }> = analysis.clarificationQuestions,
): ProjectBriefDoc {
  const verifiedConfirmed = analysis.confirmedRequirements.filter((item) => item.evidence?.verified)
  const timelineReqs = verifiedConfirmed.filter((item) => item.category === 'timeline')
  const goalReqs = verifiedConfirmed.filter((item) => item.category === 'goal')
  const responsibilityReqs = verifiedConfirmed.filter((item) => item.category === 'responsibility')

  // Section 02 — Project Overview
  const whatToBuild =
    cleanSentence(analysis.projectOverview) ||
    `Project brief prepared for ${analysis.projectTitle || 'the client request'}.`

  const primaryObjective =
    analysis.projectGoals[0]?.trim() ||
    goalReqs[0]?.title?.trim() ||
    'To be confirmed with the client.'

  const intendedOutcome =
    analysis.projectGoals.length > 1
      ? analysis.projectGoals.slice(1).join('; ')
      : goalReqs.length > 0 && goalReqs[0].description
        ? goalReqs[0].description
        : analysis.deliverables.length > 0
          ? `Deliver ${analysis.deliverables
              .slice(0, 3)
              .map((d) => d.title)
              .join(', ')} based on confirmed scope.`
          : 'To be confirmed with the client.'

  // Section 03 — Scope of Work
  const confirmed: DocConfirmedRequirement[] = verifiedConfirmed.map((item) => ({
    id: item.id,
    title: item.title,
    description: item.description,
    quote: item.evidence?.text ?? '',
    verified: true,
  }))

  const unclear: DocUnclearRequirement[] = analysis.unclearRequirements.map((item) => ({
    id: item.id,
    title: item.title,
    whatNeedsClarification: item.description,
    suggestedClarification: findLinkedQuestion(item.id, questions, item.suggestedClarification),
    priority: item.priority,
  }))

  const missing: DocMissingDecision[] = analysis.missingDecisions.map((item) => ({
    id: item.id,
    title: item.title,
    description: item.description,
    whyItMatters: item.whyItMatters,
    priority: item.priority,
    suggestedQuestion: findLinkedQuestion(item.id, questions, ''),
  }))

  // Section 05 — Timeline (never invent dates or claim proposed milestones are confirmed)
  const clientDeadline = timelineReqs.length
    ? timelineReqs
        .map((item) => (item.evidence?.text ? `${item.title} (“${item.evidence.text}”)` : item.title))
        .join('; ')
    : 'To be confirmed with the client'

  const milestones: DocMilestone[] = []
  for (const req of timelineReqs) {
    milestones.push({
      id: makeId('ms'),
      title: req.title,
      timing: req.evidence?.text ? `Client stated: “${req.evidence.text}”` : 'Specified by client',
      status: 'confirmed',
      notes: req.description,
    })
  }

  const timelineGaps = analysis.missingDecisions.filter((m) =>
    /\b(deadline|timeline|launch|date|schedule|milestone|phase)\b/i.test(`${m.title} ${m.description}`),
  )
  for (const gap of timelineGaps) {
    milestones.push({
      id: makeId('ms'),
      title: gap.title,
      timing: 'Date not specified',
      status: 'pending',
      notes: gap.whyItMatters || gap.description,
    })
  }

  if (!timelineReqs.length && timelineGaps.length === 0) {
    milestones.push({
      id: makeId('ms'),
      title: 'Target launch date & key milestones',
      timing: 'To be confirmed',
      status: 'pending',
      notes: 'No timeline or deadline was specified in the original client request.',
    })
  }

  // Standard process milestones clearly marked as Proposed suggestions (no invented dates)
  milestones.push({
    id: makeId('ms'),
    title: 'Scope & clarification sign-off',
    timing: 'Before development',
    status: 'proposed',
    notes: 'Suggested checkpoint — confirm pending decisions before locking schedule.',
  })

  // Section 06 — Deliverables (strict separation of confirmed vs proposed)
  const reqTitleById = new Map(verifiedConfirmed.map((r) => [r.id, r.title]))
  const confirmedDeliverables: DocDeliverable[] = []
  const proposedDeliverables: DocDeliverable[] = []

  for (const item of analysis.deliverables) {
    const linkedSources = item.sourceRequirementIds
      .map((id) => reqTitleById.get(id))
      .filter(Boolean) as string[]
    if (item.status === 'confirmed' && linkedSources.length > 0) {
      confirmedDeliverables.push({
        id: item.id,
        title: item.title,
        description: item.description,
        sourceOrReason: `From: ${linkedSources.join(', ')}`,
        status: 'confirmed',
      })
    } else {
      proposedDeliverables.push({
        id: item.id,
        title: item.title,
        description: item.description,
        sourceOrReason:
          linkedSources.length > 0
            ? `Suggested based on: ${linkedSources.join(', ')}`
            : 'Suggested — requires client approval',
        status: 'proposed',
      })
    }
  }

  // Section 07 — Dependencies & Required Resources (actual resources, assets, credentials, access only)
  const dependencies: DocDependency[] = []
  const seenDepKeys = new Set<string>()
  const pushDep = (dep: Omit<DocDependency, 'id'>) => {
    const key = dep.name.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
    if (!key || seenDepKeys.has(key)) return
    seenDepKeys.add(key)
    dependencies.push({ id: makeId('dep'), ...dep })
  }

  for (const item of responsibilityReqs) {
    pushDep({
      name: item.title,
      description: item.description || (item.evidence?.text ? `Client noted: “${item.evidence.text}”` : ''),
      responsibleParty: 'Client',
      status: 'pending',
    })
  }

  const ASSET_CREDENTIAL_PATTERN =
    /\b(?:logo|logos|photo|photos|image|images|copy|text|content|brand|asset|assets|credential|credentials|api key|access|domain|hosting|dataset|figma)\b/i

  for (const req of verifiedConfirmed) {
    if (req.category === 'responsibility') continue
    if (!ASSET_CREDENTIAL_PATTERN.test(`${req.title} ${req.description}`)) continue
    pushDep({
      name: req.title,
      description: req.description || (req.evidence?.text ? `Client noted: “${req.evidence.text}”` : ''),
      responsibleParty: 'Client',
      status: 'pending',
    })
  }

  return {
    schemaVersion: 1,
    docVersion: 1,
    clientName: '',
    overview: {
      whatToBuild,
      primaryObjective,
      intendedOutcome,
    },
    scope: {
      confirmed,
      unclear,
      missing,
    },
    timeline: {
      clientDeadline,
      milestones,
    },
    deliverables: {
      confirmed: confirmedDeliverables,
      proposed: proposedDeliverables,
    },
    dependencies,
  }
}

/**
 * Derives deduplicated priority-wise Pending Decisions from Section 03 (Missing + Unclear)
 * so Sections 03 and 04 never drift out of sync or duplicate questions.
 */
export function derivePendingDecisions(doc: ProjectBriefDoc): PendingDecisionRow[] {
  const rows: PendingDecisionRow[] = []
  const seenQuestions = new Set<string>()

  const pushUnique = (row: PendingDecisionRow) => {
    const qKey = row.suggestedQuestion.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
    if (qKey && seenQuestions.has(qKey)) {
      rows.push({ ...row, suggestedQuestion: '' })
      return
    }
    if (qKey) seenQuestions.add(qKey)
    rows.push(row)
  }

  for (const item of doc.scope.missing) {
    pushUnique({
      id: item.id,
      source: 'missing',
      title: item.title,
      whyItMatters: item.whyItMatters || item.description,
      suggestedQuestion: item.suggestedQuestion,
      priority: item.priority,
    })
  }

  for (const item of doc.scope.unclear) {
    pushUnique({
      id: item.id,
      source: 'unclear',
      title: item.title,
      whyItMatters: item.whatNeedsClarification,
      suggestedQuestion: item.suggestedClarification,
      priority: item.priority,
    })
  }

  const rank: Record<Priority, number> = { high: 0, medium: 1, low: 2 }
  return rows.sort((a, b) => rank[a.priority] - rank[b.priority])
}

/** Serializes ProjectBriefDoc into BriefSection[] for zero-migration DB/localStorage persistence. */
export function serializeProjectBriefDoc(doc: ProjectBriefDoc): BriefSection[] {
  const json = JSON.stringify(doc)
  const sections: BriefSection[] = []
  for (let offset = 0, part = 1; offset < json.length; offset += MAX_CHUNK_CHARS, part += 1) {
    sections.push({
      id: part === 1 ? DOC_SECTION_PREFIX : `${DOC_SECTION_PREFIX}-part-${part}`,
      title: part === 1 ? 'Project Brief Document' : `Project Brief Document (Part ${part})`,
      content: json.slice(offset, offset + MAX_CHUNK_CHARS),
    })
  }
  return sections
}

/** Restores ProjectBriefDoc from saved BriefSection[], falling back cleanly for legacy briefs. */
export function parseProjectBriefDoc(
  sections: BriefSection[] | null | undefined,
  analysis: AnalysisResult,
  questions?: QuestionItem[],
): ProjectBriefDoc {
  if (sections && sections.length > 0) {
    const docChunks = sections
      .filter((s) => s.id === DOC_SECTION_PREFIX || s.id.startsWith(`${DOC_SECTION_PREFIX}-part-`))
      .sort((a, b) => {
        if (a.id === DOC_SECTION_PREFIX) return -1
        if (b.id === DOC_SECTION_PREFIX) return 1
        return a.id.localeCompare(b.id, undefined, { numeric: true })
      })

    if (docChunks.length > 0) {
      try {
        const parsed = JSON.parse(docChunks.map((c) => c.content).join('')) as Partial<ProjectBriefDoc>
        if (parsed && parsed.schemaVersion === 1 && parsed.overview && parsed.scope && parsed.timeline && parsed.deliverables) {
          return {
            schemaVersion: 1,
            docVersion: typeof parsed.docVersion === 'number' ? parsed.docVersion : 1,
            clientName: typeof parsed.clientName === 'string' ? parsed.clientName : '',
            overview: {
              whatToBuild: parsed.overview.whatToBuild ?? '',
              primaryObjective: parsed.overview.primaryObjective ?? '',
              intendedOutcome: parsed.overview.intendedOutcome ?? '',
            },
            scope: {
              confirmed: Array.isArray(parsed.scope.confirmed) ? parsed.scope.confirmed : [],
              unclear: Array.isArray(parsed.scope.unclear) ? parsed.scope.unclear : [],
              missing: Array.isArray(parsed.scope.missing) ? parsed.scope.missing : [],
            },
            timeline: {
              clientDeadline: parsed.timeline.clientDeadline ?? 'To be confirmed with the client',
              milestones: Array.isArray(parsed.timeline.milestones) ? parsed.timeline.milestones : [],
            },
            deliverables: {
              confirmed: Array.isArray(parsed.deliverables.confirmed) ? parsed.deliverables.confirmed : [],
              proposed: Array.isArray(parsed.deliverables.proposed) ? parsed.deliverables.proposed : [],
            },
            dependencies: Array.isArray(parsed.dependencies) ? parsed.dependencies : [],
          }
        }
      } catch {
        // Fall through to build from analysis for safety.
      }
    }
  }

  return buildProjectBriefDoc(analysis, questions ?? analysis.clarificationQuestions)
}

export function buildProjectBriefPlainText(
  brief: BriefRecord,
  doc: ProjectBriefDoc,
  title: string,
): string {
  const rule = '-'.repeat(60)

  const lines: string[] = [
    `BRIEFREADY — PROJECT BRIEF`,
    `${title}${doc.clientName.trim() ? ` · Client: ${doc.clientName.trim()}` : ''}`,
    `Version v${doc.docVersion}.0`,
    '',
    `01 · ORIGINAL CLIENT REQUEST`,
    rule,
    brief.originalRequest,
    '',
    `02 · PROJECT OVERVIEW`,
    rule,
    `What we're building: ${doc.overview.whatToBuild || 'To be confirmed.'}`,
    `Primary objective: ${doc.overview.primaryObjective || 'To be confirmed.'}`,
    `Intended outcome: ${doc.overview.intendedOutcome || 'To be confirmed.'}`,
    '',
    `03 · SCOPE OF WORK`,
    rule,
    `A. Confirmed Requirements (${doc.scope.confirmed.length})`,
    ...(doc.scope.confirmed.length
      ? doc.scope.confirmed.map(
          (item, i) =>
            `${i + 1}. ${item.title}${item.description ? ` — ${item.description}` : ''}${
              item.quote ? `\n   Quote: "${item.quote}"` : ''
            }`,
        )
      : ['None confirmed yet.']),
    '',
    `B. Unclear Requirements (${doc.scope.unclear.length})`,
    ...(doc.scope.unclear.length
      ? doc.scope.unclear.map(
          (item, i) =>
            `${i + 1}. [${PRIORITY_LABELS[item.priority]}] ${item.title}${
              item.whatNeedsClarification ? ` — ${item.whatNeedsClarification}` : ''
            }${item.suggestedClarification ? `\n   Clarify: ${item.suggestedClarification}` : ''}`,
        )
      : ['None flagged.']),
    '',
    `C. Missing Decisions (${doc.scope.missing.length})`,
    ...(doc.scope.missing.length
      ? doc.scope.missing.map(
          (item, i) =>
            `${i + 1}. [${PRIORITY_LABELS[item.priority]}] ${item.title}${
              item.description ? ` — ${item.description}` : ''
            }${item.whyItMatters ? `\n   Why it matters: ${item.whyItMatters}` : ''}`,
        )
      : ['None missing.']),
    '',
    `04 · PROJECT TIMELINE`,
    rule,
    `Client-specified deadline: ${doc.timeline.clientDeadline || 'To be confirmed with the client'}`,
    ...doc.timeline.milestones.map((m) => {
      const label =
        m.status === 'confirmed'
          ? 'Confirmed'
          : m.status === 'pending'
            ? 'Pending decision'
            : 'Proposed suggestion'
      return `- [${label}] ${m.title} (${m.timing})${m.notes ? ` — ${m.notes}` : ''}`
    }),
    '',
    `05 · DELIVERABLES & EXPECTED OUTCOMES`,
    rule,
    `A. Confirmed Deliverables (${doc.deliverables.confirmed.length})`,
    ...(doc.deliverables.confirmed.length
      ? doc.deliverables.confirmed.map(
          (d, i) => `${i + 1}. ${d.title}${d.description ? ` — ${d.description}` : ''}`,
        )
      : ['None confirmed yet.']),
    '',
    `B. Proposed Deliverables — Requires Client Approval (${doc.deliverables.proposed.length})`,
    ...(doc.deliverables.proposed.length
      ? doc.deliverables.proposed.map(
          (d, i) => `${i + 1}. ${d.title}${d.description ? ` — ${d.description}` : ''}`,
        )
      : ['None proposed.']),
    '',
    `06 · DEPENDENCIES & REQUIRED RESOURCES`,
    rule,
    ...(doc.dependencies.length
      ? doc.dependencies.map((dep, i) => {
          const status =
            dep.status === 'available'
              ? 'Available'
              : dep.status === 'pending'
                ? 'Pending'
                : 'To be confirmed'
          return `${i + 1}. ${dep.name} [${status}]${dep.responsibleParty ? ` (${dep.responsibleParty})` : ''}${
            dep.description ? ` — ${dep.description}` : ''
          }`
        })
      : ['To be confirmed with the client before development begins.']),
  ]

  return lines.join('\n').trim()
}

export function buildConfirmationEmail(
  doc: ProjectBriefDoc,
  title: string,
  variant: 'text' | 'pdf',
): { subject: string; body: string } {
  const greeting = doc.clientName.trim() ? `Hi ${doc.clientName.trim()},` : 'Hi,'
  const subject = `Project Brief for Confirmation — ${title}`

  if (variant === 'pdf') {
    const body = [
      greeting,
      '',
      `I have prepared the project brief PDF for "${title}" (Version v${doc.docVersion}.0).`,
      '',
      'Please review the attached project brief and confirm whether the requirements, scope of work, deliverables and timeline accurately reflect our discussion.',
      '',
      'Please also review the pending clarification items so that we can finalize the project scope before development begins.',
      '',
      'Let me know if you have any edits or questions.',
      '',
      'Best regards,',
    ].join('\n')
    return { subject, body }
  }

  const pending = derivePendingDecisions(doc)
  const confirmedLines = doc.scope.confirmed.length
    ? doc.scope.confirmed.map((item) => `- ${item.title}`).join('\n')
    : '- (None confirmed yet — please advise.)'

  const pendingLines = pending.length
    ? pending
        .slice(0, 12)
        .map((item, i) => `${i + 1}. [${PRIORITY_LABELS[item.priority]}] ${item.title}${item.suggestedQuestion ? ` — ${item.suggestedQuestion}` : ''}`)
        .join('\n')
    : '- No pending clarification items.'

  const confirmedDeliv = doc.deliverables.confirmed.length
    ? doc.deliverables.confirmed.map((d) => `- ${d.title} (Confirmed)`).join('\n')
    : ''
  const proposedDeliv = doc.deliverables.proposed.length
    ? doc.deliverables.proposed.map((d) => `- ${d.title} (Proposed — needs approval)`).join('\n')
    : ''
  const delivBlock = [confirmedDeliv, proposedDeliv].filter(Boolean).join('\n') || '- To be confirmed.'

  const body = [
    greeting,
    '',
    `Please review the project brief summary below for "${title}" and confirm whether the requirements, scope of work, deliverables and timeline accurately reflect our discussion.`,
    '',
    'PROJECT OVERVIEW',
    doc.overview.whatToBuild || 'To be confirmed.',
    '',
    'CONFIRMED SCOPE',
    confirmedLines,
    '',
    'PENDING DECISIONS & CLARIFICATIONS',
    pendingLines,
    '',
    'DELIVERABLES',
    delivBlock,
    '',
    `TIMELINE: ${doc.timeline.clientDeadline || 'To be confirmed with the client'}`,
    '',
    'Please also review the pending clarification items so that we can finalize the project scope before development begins.',
    '',
    'Best regards,',
  ].join('\n')

  return { subject, body }
}

export function buildGmailComposeUrl(input: {
  to?: string
  subject: string
  body: string
}): string {
  const parts = ['view=cm', 'fs=1']
  const recipient = input.to?.trim()
  if (recipient) {
    parts.push(`to=${encodeURIComponent(recipient)}`)
  }
  parts.push(`su=${encodeURIComponent(input.subject)}`)
  parts.push(`body=${encodeURIComponent(input.body)}`)
  return `https://mail.google.com/mail/?${parts.join('&')}`
}
