import type {
  AnalysisResult,
  BriefSection,
  ChecklistItem,
  ConfirmedRequirement,
  Priority,
  QuestionItem,
} from '@/lib/types'

export const PLACEHOLDER = 'To be confirmed with the client.'

const MAX_SECTION_CONTENT = 20_000

export const BRIEF_SECTION_TITLES = [
  'Project overview',
  'Scope of work',
  'Features and requirements',
  'Timeline',
  'Required assets',
  'Pending confirmations',
] as const

export function makeId(prefix: string) {
  return `${prefix}_${crypto.randomUUID()}`
}

function bullets(lines: string[]) {
  return lines.map((line) => `- ${line}`).join('\n')
}

function section(id: string, title: string, content: string): BriefSection {
  return { id, title, content: content.trim() ? content.trim().slice(0, MAX_SECTION_CONTENT) : PLACEHOLDER }
}

function verifiedConfirmed(analysis: AnalysisResult): ConfirmedRequirement[] {
  return analysis.confirmedRequirements.filter((item) => item.evidence?.verified)
}

function confirmedInCategories(analysis: AnalysisResult, categories: ConfirmedRequirement['category'][]) {
  return verifiedConfirmed(analysis).filter((item) => categories.includes(item.category))
}

function describe(item: { title: string; description: string }) {
  return item.description ? `${item.title} — ${item.description}` : item.title
}

/**
 * Seeds the editable project brief from the analysis. Only evidence-verified
 * confirmations become facts; everything unresolved is labelled as such and
 * untouched sections say so explicitly instead of guessing.
 */
export function buildInitialSections(analysis: AnalysisResult): BriefSection[] {
  const confirmed = verifiedConfirmed(analysis)
  const goals = confirmedInCategories(analysis, ['goal'])
  const featuresAndReqs = confirmedInCategories(analysis, [
    'functional',
    'feature',
    'non-functional',
    'technical',
    'platform',
    'constraint',
  ])
  const timelineAndBudget = confirmedInCategories(analysis, ['timeline', 'budget'])
  const assetsAndResponsibilities = confirmedInCategories(analysis, ['responsibility'])

  const confirmedDeliverables = analysis.deliverables.filter((item) => item.status === 'confirmed')
  const proposedDeliverables = analysis.deliverables.filter((item) => item.status === 'proposed')

  const scopeLines: string[] = []
  if (analysis.projectGoals.length || goals.length) {
    scopeLines.push('Goals:')
    for (const goal of analysis.projectGoals) scopeLines.push(`- ${goal}`)
    for (const goal of goals) {
      if (!analysis.projectGoals.includes(goal.title)) scopeLines.push(`- ${describe(goal)}`)
    }
  }
  if (confirmedDeliverables.length) {
    if (scopeLines.length) scopeLines.push('')
    scopeLines.push('Confirmed deliverables:')
    for (const item of confirmedDeliverables) scopeLines.push(`- ${describe(item)}`)
  } else if (confirmed.length) {
    if (scopeLines.length) scopeLines.push('')
    scopeLines.push('Confirmed scope items:')
    for (const item of confirmed) scopeLines.push(`- ${describe(item)}`)
  }
  if (proposedDeliverables.length) {
    if (scopeLines.length) scopeLines.push('')
    scopeLines.push('Proposed deliverables (pending client approval):')
    for (const item of proposedDeliverables) scopeLines.push(`- ${describe(item)}`)
  }

  const pendingLines = [
    ...analysis.unclearRequirements.map(
      (item) =>
        `Unclear — ${item.title}: ${item.suggestedClarification || item.description}${
          item.evidenceIssue ? ` (Flagged: ${item.evidenceIssue.message})` : ''
        }`,
    ),
    ...analysis.missingDecisions.map((item) => `Missing decision — ${item.title}: ${item.whyItMatters || item.description}`),
    ...analysis.conflicts.map(
      (item) => `Conflict — ${item.title}: ${item.resolutionQuestion || item.description}`,
    ),
    ...(analysis.suggestedRequirements ?? []).map(
      (item) => `Needs verification — ${item.title}: ${item.issue.message}`,
    ),
    ...analysis.confirmedRequirements
      .filter((item) => !item.evidence?.verified)
      .map(
        (item) =>
          `Needs verification — ${item.title}: ${item.description || 'The supporting quotation could not be verified.'}`,
      ),
    ...(analysis.flaggedFindings ?? []).map(
      (item) => `Flagged conflict — ${item.title}: ${item.issue.message}`,
    ),
  ]

  return [
    section('overview', 'Project overview', analysis.projectOverview),
    section('scope', 'Scope of work', scopeLines.length ? scopeLines.join('\n') : ''),
    section(
      'features',
      'Features and requirements',
      featuresAndReqs.length ? bullets(featuresAndReqs.map(describe)) : '',
    ),
    section(
      'timeline',
      'Timeline',
      timelineAndBudget.length ? bullets(timelineAndBudget.map(describe)) : '',
    ),
    section(
      'assets',
      'Required assets',
      assetsAndResponsibilities.length ? bullets(assetsAndResponsibilities.map(describe)) : '',
    ),
    section(
      'pending',
      'Pending confirmations',
      pendingLines.length
        ? bullets(pendingLines)
        : 'No pending confirmations were identified from the client message.',
    ),
  ]
}

export function buildInitialChecklist(analysis: AnalysisResult): ChecklistItem[] {
  return analysis.deliverables.map((deliverable, index) => ({
    id: makeId('chk'),
    title: deliverable.title,
    description: deliverable.description,
    status: deliverable.status,
    isCompleted: false,
    notes: '',
    sourceRequirementIds: deliverable.sourceRequirementIds,
    sortOrder: index,
  }))
}

const PRIORITY_RANK: Record<Priority, number> = { high: 0, medium: 1, low: 2 }

export function buildInitialQuestions(analysis: AnalysisResult): QuestionItem[] {
  return [...analysis.clarificationQuestions]
    .sort((a, b) => PRIORITY_RANK[a.priority] - PRIORITY_RANK[b.priority])
    .map((question, index) => ({
      id: makeId('qs'),
      question: question.question,
      reason: question.reason,
      priority: question.priority,
      relatedGapIds: question.relatedGapIds,
      sortOrder: index,
    }))
}
