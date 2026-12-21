import { jsPDF } from 'jspdf'
import { collectGaps, gapTitleMap } from '@/lib/brief/gaps'
import { formatLongDate } from '@/lib/export/report'
import {
  CATEGORY_LABELS,
  PRIORITY_LABELS,
  type BriefRecord,
  type BriefSection,
  type ChecklistItem,
  type Priority,
  type QuestionItem,
} from '@/lib/types'

const COLORS = {
  navy: '#092f68',
  blue: '#0875e8',
  body: '#142b48',
  muted: '#5a6d85',
  surface: '#f5f8fc',
  border: '#dce8f5',
  confirmed: '#14653c',
  unclear: '#8a5300',
  missing: '#9a3b1c',
  conflict: '#9b2626',
  white: '#ffffff',
} as const

const PDF_UNICODE_FIXES: Array<[RegExp, string]> = [
  [/[\u2010-\u2015\u2212]/g, '-'],
  [/[\u2018\u2019\u201a\u201b\u2032]/g, "'"],
  [/[\u201c\u201d\u201e\u2033]/g, '"'],
  [/\u2026/g, '...'],
  [/\u2022/g, '-'],
  [/\u00a0/g, ' '],
  [/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''],
]

function pdfSafe(text: string) {
  return PDF_UNICODE_FIXES.reduce((acc, [pattern, replacement]) => acc.replace(pattern, replacement), text)
}

function hexToRgb(hex: string): [number, number, number] {
  const value = hex.replace('#', '')
  return [
    Number.parseInt(value.slice(0, 2), 16),
    Number.parseInt(value.slice(2, 4), 16),
    Number.parseInt(value.slice(4, 6), 16),
  ]
}

type ParagraphOptions = {
  size?: number
  style?: 'normal' | 'bold' | 'italic'
  color?: string
  indent?: number
  after?: number
}

const PRIORITY_ORDER: Priority[] = ['high', 'medium', 'low']

function createPdfHelpers(doc: jsPDF) {
  const pageWidth = doc.internal.pageSize.getWidth()
  const pageHeight = doc.internal.pageSize.getHeight()
  const marginX = 48
  const contentWidth = pageWidth - marginX * 2
  const topY = 56
  const bottomLimit = pageHeight - 56
  let y = topY

  const setFill = (color: string) => doc.setFillColor(...hexToRgb(color))
  const setDraw = (color: string) => doc.setDrawColor(...hexToRgb(color))
  const setText = (color: string) => doc.setTextColor(...hexToRgb(color))

  function ensureSpace(height: number) {
    if (y + height > bottomLimit) {
      doc.addPage()
      y = topY
    }
  }

  function writeLines(
    lines: string[],
    options: ParagraphOptions & { lineHeight?: number } = {},
  ) {
    const size = options.size ?? 9.5
    const indent = options.indent ?? 0
    const lineHeight = options.lineHeight ?? size * 1.45
    doc.setFont('helvetica', options.style ?? 'normal')
    doc.setFontSize(size)
    setText(options.color ?? COLORS.body)
    for (const line of lines) {
      ensureSpace(lineHeight)
      doc.text(line, marginX + indent, y, { baseline: 'top' })
      y += lineHeight
    }
    y += options.after ?? 4
  }

  function paragraph(text: string, options: ParagraphOptions = {}) {
    const indent = options.indent ?? 0
    doc.setFont('helvetica', options.style ?? 'normal')
    doc.setFontSize(options.size ?? 9.5)
    const wrapped = doc.splitTextToSize(pdfSafe(text), contentWidth - indent) as string[]
    writeLines(wrapped, options)
  }

  function sectionHeading(number: string, title: string) {
    ensureSpace(48)
    y += 14
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(8)
    setText(COLORS.blue)
    doc.text(pdfSafe(`SECTION ${number}`), marginX, y, { baseline: 'top' })
    y += 12
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(13)
    setText(COLORS.navy)
    doc.text(pdfSafe(title), marginX, y, { baseline: 'top' })
    y += 18
    setDraw(COLORS.border)
    doc.setLineWidth(0.8)
    doc.line(marginX, y, marginX + contentWidth, y)
    y += 10
  }

  function subHeading(title: string, color: string = COLORS.blue) {
    ensureSpace(24)
    y += 5
    paragraph(title.toUpperCase(), { size: 8, style: 'bold', color, after: 4 })
  }

  function bullet(text: string, options: ParagraphOptions = {}) {
    const size = options.size ?? 9.5
    const lineHeight = size * 1.45
    const indent = options.indent ?? 0
    doc.setFont('helvetica', options.style ?? 'normal')
    doc.setFontSize(size)
    const wrapped = doc.splitTextToSize(pdfSafe(text), contentWidth - 16 - indent) as string[]
    wrapped.forEach((line, index) => {
      ensureSpace(lineHeight)
      if (index === 0) {
        setFill(options.color ?? COLORS.blue)
        doc.circle(marginX + indent + 4, y + size * 0.48, 1.5, 'F')
      }
      doc.setFont('helvetica', options.style ?? 'normal')
      doc.setFontSize(size)
      setText(options.color ?? COLORS.body)
      doc.text(line, marginX + indent + 13, y, { baseline: 'top' })
      y += lineHeight
    })
    y += options.after ?? 2.5
  }

  function bulletOrParagraph(rawLine: string) {
    const line = rawLine.trim()
    if (!line) {
      y += 4
      return
    }
    if (line.startsWith('- ')) {
      bullet(line.slice(2))
      return
    }
    paragraph(line, { indent: 0, after: 2.5 })
  }

  function drawHeader(label: string, title: string, subtitleDate: string) {
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(9.5)
    setText(COLORS.blue)
    doc.text(label, marginX, y, { baseline: 'top' })
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(8.5)
    setText(COLORS.muted)
    doc.text(subtitleDate, pageWidth - marginX, y, { baseline: 'top', align: 'right' })
    y += 24

    doc.setFont('helvetica', 'bold')
    doc.setFontSize(20)
    const titleLines = doc.splitTextToSize(pdfSafe(title), contentWidth) as string[]
    for (const line of titleLines) {
      ensureSpace(26)
      doc.setFont('helvetica', 'bold')
      doc.setFontSize(20)
      setText(COLORS.navy)
      doc.text(line, marginX, y, { baseline: 'top' })
      y += 26
    }
    y += 4
  }

  function drawFooters(note: string) {
    const pageCount = doc.getNumberOfPages()
    for (let page = 1; page <= pageCount; page++) {
      doc.setPage(page)
      doc.setFont('helvetica', 'normal')
      doc.setFontSize(8)
      setText(COLORS.muted)
      doc.text(pdfSafe(note), marginX, pageHeight - 30, { baseline: 'top' })
      doc.text(`Page ${page} of ${pageCount}`, pageWidth - marginX, pageHeight - 30, {
        baseline: 'top',
        align: 'right',
      })
    }
  }

  return {
    marginX,
    contentWidth,
    getY: () => y,
    addY: (delta: number) => {
      y += delta
    },
    setFill,
    setDraw,
    setText,
    ensureSpace,
    paragraph,
    sectionHeading,
    subHeading,
    bullet,
    bulletOrParagraph,
    drawHeader,
    drawFooters,
  }
}

export function buildBriefPdf(
  brief: BriefRecord,
  sections: BriefSection[],
  _checklist: ChecklistItem[],
  questions: QuestionItem[],
  nextStepDone: number[] = [],
): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true })
  const h = createPdfHelpers(doc)
  const { analysis } = brief
  const verifiedConfirmed = analysis.confirmedRequirements.filter((item) => item.evidence?.verified)

  h.drawHeader(
    'BRIEFREADY · MY BRIEF REPORT',
    brief.title,
    `Analysed ${formatLongDate(analysis.analyzedAt)}`,
  )

  // SECTION 01 — OVERVIEW
  h.sectionHeading('01', 'Overview')
  h.subHeading('Original client message')
  h.paragraph(brief.originalRequest, { style: 'italic', color: COLORS.muted, indent: 12, after: 6 })

  h.subHeading("Let's understand what your client needs")
  if (analysis.projectOverview) {
    h.paragraph(analysis.projectOverview, { after: 4 })
  }
  if (analysis.projectGoals.length) {
    analysis.projectGoals.forEach((goal) => h.bullet(goal))
    h.addY(4)
  }

  h.ensureSpace(50)
  const metricGap = 8
  const metricWidth = (h.contentWidth - metricGap * 3) / 4
  const metrics = [
    { label: 'Confirmed', value: String(verifiedConfirmed.length), color: COLORS.confirmed },
    { label: 'Unclear', value: String(analysis.unclearRequirements.length), color: COLORS.unclear },
    { label: 'Missing', value: String(analysis.missingDecisions.length), color: COLORS.missing },
    { label: 'Questions', value: String(questions.length), color: COLORS.blue },
  ]
  const barY = h.getY()
  metrics.forEach((metric, index) => {
    const x = h.marginX + index * (metricWidth + metricGap)
    h.setFill(COLORS.surface)
    h.setDraw(COLORS.border)
    doc.setLineWidth(0.7)
    doc.roundedRect(x, barY, metricWidth, 40, 4, 4, 'FD')
    doc.setFont('helvetica', 'bold')
    doc.setFontSize(15)
    h.setText(metric.color)
    doc.text(metric.value, x + 10, barY + 8, { baseline: 'top' })
    doc.setFont('helvetica', 'normal')
    doc.setFontSize(7.5)
    h.setText(COLORS.muted)
    doc.text(metric.label, x + 10, barY + 26, { baseline: 'top' })
  })
  h.addY(48)

  // SECTION 02 — REQUIREMENTS ANALYSIS
  h.sectionHeading('02', 'Requirements analysis')

  h.subHeading(`A. Confirmed (${verifiedConfirmed.length})`, COLORS.confirmed)
  if (!verifiedConfirmed.length) {
    h.paragraph('No requirement could be verified directly from the client message.', { color: COLORS.muted })
  } else {
    verifiedConfirmed.forEach((item, index) => {
      h.paragraph(
        `${index + 1}. ${item.title} [${CATEGORY_LABELS[item.category]}]`,
        { style: 'bold', color: COLORS.navy, after: 2 },
      )
      if (item.description) h.paragraph(item.description, { size: 9, indent: 12, after: 2 })
      if (item.evidence?.text) {
        h.paragraph(`"${item.evidence.text}"`, { size: 8.8, style: 'italic', color: COLORS.muted, indent: 12, after: 5 })
      }
    })
  }

  h.subHeading(`B. Unclear (${analysis.unclearRequirements.length})`, COLORS.unclear)
  if (!analysis.unclearRequirements.length) {
    h.paragraph('No unclear requirements were flagged.', { color: COLORS.muted })
  } else {
    analysis.unclearRequirements.forEach((item, index) => {
      h.paragraph(`${index + 1}. ${item.title} [${PRIORITY_LABELS[item.priority]}]`, {
        style: 'bold',
        color: COLORS.navy,
        after: 2,
      })
      if (item.description) h.paragraph(item.description, { size: 9, indent: 12, after: 2 })
      if (item.suggestedClarification) {
        h.paragraph(`Clarify: ${item.suggestedClarification}`, { size: 9, color: COLORS.blue, indent: 12, after: 5 })
      }
    })
  }

  h.subHeading(`C. Missing (${analysis.missingDecisions.length})`, COLORS.missing)
  if (!analysis.missingDecisions.length) {
    h.paragraph('No missing decisions were identified.', { color: COLORS.muted })
  } else {
    for (const priority of PRIORITY_ORDER) {
      const group = analysis.missingDecisions.filter((item) => item.priority === priority)
      if (!group.length) continue
      h.paragraph(`${PRIORITY_LABELS[priority]} priority`, { size: 8.2, style: 'bold', color: COLORS.navy, after: 3 })
      group.forEach((item) => {
        h.bullet(item.title, { style: 'bold', color: COLORS.navy, after: 1.5 })
        if (item.description) h.paragraph(item.description, { size: 8.8, indent: 14, after: 1.5 })
        if (item.whyItMatters) {
          h.paragraph(`Why it matters: ${item.whyItMatters}`, {
            size: 8.8,
            style: 'italic',
            color: COLORS.muted,
            indent: 14,
            after: 4,
          })
        }
      })
    }
  }

  // SECTION 03 — CLIENT CLARIFICATION QUESTIONS
  h.sectionHeading('03', 'Client clarification questions')
  if (!questions.length) {
    h.paragraph('No client questions yet.', { color: COLORS.muted })
  } else {
    const titles = gapTitleMap(collectGaps(analysis))
    for (const priority of PRIORITY_ORDER) {
      const group = questions.filter((item) => item.priority === priority)
      if (!group.length) continue
      h.subHeading(`${PRIORITY_LABELS[priority]} priority (${group.length})`)
      group.forEach((item, index) => {
        h.paragraph(`${index + 1}. ${item.question}`, { style: 'bold', color: COLORS.body, after: 1.5 })
        if (item.reason) {
          h.paragraph(`Why it matters: ${item.reason}`, {
            size: 8.8,
            style: 'italic',
            color: COLORS.muted,
            indent: 14,
            after: 1.5,
          })
        }
        const related = item.relatedGapIds.map((id) => titles.get(id)).filter(Boolean) as string[]
        if (related.length) {
          h.paragraph(`Related: ${related.join('; ')}`, { size: 8.5, color: COLORS.muted, indent: 14, after: 1.5 })
        }
        h.addY(4)
      })
    }
  }

  // SECTION 04 — YOUR PROJECT DOCUMENT
  h.sectionHeading('04', 'Your project document')
  for (const section of sections) {
    h.subHeading(section.title)
    for (const line of section.content.split('\n')) {
      h.bulletOrParagraph(line)
    }
    h.addY(5)
  }

  // SECTION 05 — RECOMMENDED NEXT STEPS
  h.sectionHeading('05', 'Recommended next steps')
  if (!analysis.nextSteps.length) {
    h.paragraph('No next steps listed.', { color: COLORS.muted })
  } else {
    analysis.nextSteps.forEach((step, index) => {
      const checked = nextStepDone.includes(index)
      h.paragraph(`${checked ? '[x]' : '[ ]'} ${index + 1}. ${step}`, {
        color: checked ? COLORS.muted : COLORS.body,
        after: 4,
      })
    })
  }

  h.drawFooters("BriefReady — My Brief report. Quotes were verified against the client's original message.")
  return doc
}

export function buildBriefOnlyPdf(title: string, sections: BriefSection[], analyzedAt: string): jsPDF {
  const doc = new jsPDF({ unit: 'pt', format: 'a4', compress: true })
  const h = createPdfHelpers(doc)

  h.drawHeader('BRIEFREADY · YOUR PROJECT DOCUMENT', title, `Analysed ${formatLongDate(analyzedAt)}`)
  for (const section of sections) {
    h.subHeading(section.title)
    for (const line of section.content.split('\n')) {
      h.bulletOrParagraph(line)
    }
    h.addY(6)
  }
  h.drawFooters('BriefReady — editable project document.')
  return doc
}

export function pdfFileName(title: string) {
  const slug = title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60)
  return `${slug || 'briefready-brief'}-brief.pdf`
}
