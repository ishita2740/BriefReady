import { collectGaps, gapTitleMap } from '@/lib/brief/gaps'
import { buildInitialSections } from '@/lib/brief/builder'
import {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  type AnalysisResult,
  type BriefRecord,
  type BriefSection,
  type ChecklistItem,
  type Priority,
  type QuestionItem,
} from '@/lib/types'

export function resolveSections(brief: BriefRecord): BriefSection[] {
  return brief.editedBrief ? brief.editedBrief.sections : buildInitialSections(brief.analysis)
}

export function formatDate(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' })
}

export function formatLongDate(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  return date.toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' })
}

const RULE = '-'.repeat(64)

export function buildOriginalRequestText(brief: BriefRecord) {
  return brief.originalRequest
}

export function buildAnalysisText(analysis: AnalysisResult, title: string) {
  const lines: string[] = [`REQUIREMENT ANALYSIS — ${title}`, '']
  const verified = analysis.confirmedRequirements.filter((item) => item.evidence?.verified)
  const unverifiedConfirmed = analysis.confirmedRequirements.filter((item) => !item.evidence?.verified)
  const suggested = analysis.suggestedRequirements ?? []
  const flaggedFindings = analysis.flaggedFindings ?? []

  lines.push('OVERVIEW', analysis.projectOverview || 'Not stated.', '')
  if (analysis.projectGoals.length) {
    lines.push('PROJECT GOALS', ...analysis.projectGoals.map((goal) => `- ${goal}`), '')
  }

  lines.push(`CONFIRMED REQUIREMENTS (${verified.length})`)
  if (verified.length) {
    verified.forEach((item, index) => {
      lines.push(`${index + 1}. ${item.title} [${CATEGORY_LABELS[item.category]}]`)
      if (item.description) lines.push(`   ${item.description}`)
      lines.push(`   Evidence: "${item.evidence?.text ?? ''}"`)
    })
  } else {
    lines.push('None were confirmed from the message.')
  }
  if (suggested.length || unverifiedConfirmed.length) {
    const total = suggested.length + unverifiedConfirmed.length
    lines.push('', `FLAGGED — QUOTATION NOT VERIFIED (${total}) — not treated as confirmed scope`)
    suggested.forEach((item, index) => {
      lines.push(`${index + 1}. ${item.title}${item.description ? ` — ${item.description}` : ''}`)
      lines.push(`   Flag: ${item.issue.message}`)
      const proposed = item.issue.proposedQuote ?? item.proposedQuote
      if (proposed) lines.push(`   Proposed quote (unverified): "${proposed}"`)
    })
    unverifiedConfirmed.forEach((item, index) => {
      lines.push(`${suggested.length + index + 1}. ${item.title}${item.description ? ` — ${item.description}` : ''}`)
      lines.push('   Flag: The supporting quotation could not be verified against the original request.')
    })
  }
  lines.push('')

  lines.push(`UNCLEAR REQUIREMENTS (${analysis.unclearRequirements.length})`)
  if (analysis.unclearRequirements.length) {
    analysis.unclearRequirements.forEach((item, index) => {
      lines.push(`${index + 1}. ${item.title} [${PRIORITY_LABELS[item.priority]}]`)
      if (item.evidence?.text) lines.push(`   Quote: "${item.evidence.text}"`)
      if (item.evidenceIssue) lines.push(`   Flag: ${item.evidenceIssue.message}`)
      if (item.description) lines.push(`   Why it is unclear: ${item.description}`)
      if (item.suggestedClarification) lines.push(`   Clarify: ${item.suggestedClarification}`)
    })
  } else {
    lines.push('None identified.')
  }
  lines.push('')

  lines.push(`MISSING DECISIONS (${analysis.missingDecisions.length})`)
  if (analysis.missingDecisions.length) {
    analysis.missingDecisions.forEach((item, index) => {
      lines.push(`${index + 1}. ${item.title} [${PRIORITY_LABELS[item.priority]}]`)
      if (item.description) lines.push(`   ${item.description}`)
      if (item.whyItMatters) lines.push(`   Why it matters: ${item.whyItMatters}`)
    })
  } else {
    lines.push('None identified.')
  }
  lines.push('')

  if (analysis.conflicts.length) {
    lines.push(`CONFLICTS (${analysis.conflicts.length})`)
    analysis.conflicts.forEach((item, index) => {
      lines.push(`${index + 1}. ${item.title}`)
      if (item.description) lines.push(`   ${item.description}`)
      item.quotes.forEach((quote) => lines.push(`   Quote: "${quote.text}"`))
      if (item.resolutionQuestion) lines.push(`   Resolve by asking: ${item.resolutionQuestion}`)
    })
    lines.push('')
  }

  if (flaggedFindings.length) {
    lines.push(`FLAGGED FOR REVIEW (${flaggedFindings.length}) — quotation could not be verified`)
    flaggedFindings.forEach((item, index) => {
      lines.push(`${index + 1}. ${item.title}`)
      if (item.description) lines.push(`   ${item.description}`)
      lines.push(`   Flag: ${item.issue.message}`)
      item.proposedQuotes.forEach((quote) => lines.push(`   Proposed quote (unverified): "${quote}"`))
    })
    lines.push('')
  }

  lines.push(`DELIVERABLES (${analysis.deliverables.length})`)
  if (analysis.deliverables.length) {
    analysis.deliverables.forEach((item, index) => {
      const status = item.status === 'confirmed' ? 'Confirmed' : 'Proposed — needs approval'
      lines.push(`${index + 1}. ${item.title} [${status}]`)
      if (item.description) lines.push(`   ${item.description}`)
    })
  } else {
    lines.push('None identified.')
  }
  lines.push('')

  lines.push(`CLIENT QUESTIONS (${analysis.clarificationQuestions.length})`)
  if (analysis.clarificationQuestions.length) {
    analysis.clarificationQuestions.forEach((item, index) => {
      lines.push(`${index + 1}. [${PRIORITY_LABELS[item.priority]}] ${item.question}`)
      if (item.reason) lines.push(`   Why it matters: ${item.reason}`)
    })
  } else {
    lines.push('None needed.')
  }
  lines.push('')

  if (analysis.nextSteps.length) {
    lines.push('NEXT STEPS', ...analysis.nextSteps.map((item, index) => `${index + 1}. ${item}`))
  }

  return lines.join('\n').trim()
}

export function buildBriefText(title: string, sections: BriefSection[]) {
  const body = sections
    .map((section) => `${section.title.toUpperCase()}\n${section.content.trim() || '—'}`)
    .join('\n\n')
  return `${title.toUpperCase()}\n${'='.repeat(Math.max(title.length, 12))}\n\n${body}`
}

export function buildChecklistText(items: ChecklistItem[]) {
  if (!items.length) return 'No deliverables have been added yet.'
  const groups: Array<{ label: string; status: ChecklistItem['status'] }> = [
    { label: 'CONFIRMED DELIVERABLES', status: 'confirmed' },
    { label: 'PROPOSED DELIVERABLES — NEEDS CLIENT APPROVAL', status: 'proposed' },
  ]
  const blocks: string[] = []
  for (const group of groups) {
    const groupItems = items.filter((item) => item.status === group.status)
    if (!groupItems.length) continue
    const lines = [group.label]
    groupItems.forEach((item) => {
      lines.push(`${item.isCompleted ? '[x]' : '[ ]'} ${item.title}`)
      if (item.description) lines.push(`    ${item.description}`)
      if (item.notes.trim()) lines.push(`    Notes: ${item.notes.trim()}`)
    })
    blocks.push(lines.join('\n'))
  }
  return blocks.join('\n\n')
}

const PRIORITY_ORDER: Priority[] = ['high', 'medium', 'low']

export function buildQuestionsText(questions: QuestionItem[], analysis: AnalysisResult) {
  if (!questions.length) return 'No client questions yet.'
  const titles = gapTitleMap(collectGaps(analysis))
  const blocks: string[] = []
  for (const priority of PRIORITY_ORDER) {
    const group = questions.filter((item) => item.priority === priority)
    if (!group.length) continue
    const lines = [`${PRIORITY_LABELS[priority].toUpperCase()} PRIORITY`]
    group.forEach((item, index) => {
      lines.push(`${index + 1}. ${item.question}`)
      if (item.reason) lines.push(`   Why it matters: ${item.reason}`)
      const related = item.relatedGapIds.map((id) => titles.get(id)).filter(Boolean)
      if (related.length) lines.push(`   Related: ${related.join('; ')}`)
    })
    blocks.push(lines.join('\n'))
  }
  return blocks.join('\n\n')
}

export function buildClientEmailSubject(title: string) {
  return `Quick questions to confirm ${title}`
}

export function buildClientEmailBody(brief: BriefRecord, questions: QuestionItem[]) {
  const ordered = PRIORITY_ORDER.flatMap((priority) => questions.filter((item) => item.priority === priority))
  const numbered = ordered.map((item, index) => `${index + 1}. ${item.question}`).join('\n')
  return [
    'Hi,',
    '',
    `Thanks for sharing the requirements for ${brief.title}. Before we finalize the project scope, could you quickly clarify a few points?`,
    '',
    numbered || '(No questions yet.)',
    '',
    "Once I have your answers, I'll update the project document and confirm the final scope and next steps.",
    '',
    'Best regards,',
  ].join('\n')
}

export function buildClientEmailMailto(brief: BriefRecord, questions: QuestionItem[], recipient = '') {
  const to = encodeURIComponent(recipient.trim())
  const params = new URLSearchParams({
    subject: buildClientEmailSubject(brief.title),
    body: buildClientEmailBody(brief, questions),
  })
  const query = params.toString().replace(/\+/g, '%20')
  return `mailto:${to}?${query}`
}

export function buildClientQuestionnaireText(brief: BriefRecord, questions: QuestionItem[]) {
  return `Subject: ${buildClientEmailSubject(brief.title)}\n\n${buildClientEmailBody(brief, questions)}`
}

export function buildCompleteReport(
  brief: BriefRecord,
  sections: BriefSection[],
  _checklist: ChecklistItem[],
  questions: QuestionItem[],
  nextStepDone: number[] = [],
) {
  const verified = brief.analysis.confirmedRequirements.filter((item) => item.evidence?.verified)
  const nextStepLines = brief.analysis.nextSteps.length
    ? brief.analysis.nextSteps
        .map((step, idx) => `${nextStepDone.includes(idx) ? '[x]' : '[ ]'} ${idx + 1}. ${step}`)
        .join('\n')
    : 'No next steps listed.'

  const blocks = [
    `BRIEFREADY — MY BRIEF REPORT\n${brief.title}\nAnalysed ${formatLongDate(brief.analysis.analyzedAt)} · Generated ${formatLongDate(new Date().toISOString())}`,
    `01 · OVERVIEW\n${RULE}\nORIGINAL CLIENT REQUEST\n${brief.originalRequest}\n\nSUMMARY\n${brief.analysis.projectOverview || 'Not stated.'}\n\nConfirmed requirements: ${verified.length}\nUnclear requirements: ${brief.analysis.unclearRequirements.length}\nMissing decisions: ${brief.analysis.missingDecisions.length}\nQuestions to ask: ${questions.length}`,
    `02 · REQUIREMENTS ANALYSIS\n${RULE}\n${buildAnalysisText(brief.analysis, brief.title)}`,
    `03 · CLIENT CLARIFICATION QUESTIONS\n${RULE}\n${buildQuestionsText(questions, brief.analysis)}`,
    `04 · YOUR PROJECT DOCUMENT\n${RULE}\n${buildBriefText(brief.title, sections)}`,
    `05 · RECOMMENDED NEXT STEPS\n${RULE}\n${nextStepLines}`,
  ]
  return `${blocks.join(`\n\n${RULE}\n\n`)}\n`
}
