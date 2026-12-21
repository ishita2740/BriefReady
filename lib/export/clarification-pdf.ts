import { jsPDF } from 'jspdf'
import { formatLongDate } from '@/lib/export/report'
import { PRIORITY_LABELS, type Priority, type QuestionItem } from '@/lib/types'

type RGB = [number, number, number]

const COLORS = {
  navy: '#092f68',
  indigo: '#4f46e5',
  body: '#1e293b',
  muted: '#5a6d85',
  border: '#dce6f2',
  line: '#cbd5e1',
  surface: '#f8fafc',
  white: '#ffffff',
  highText: '#991b1b',
  highBg: '#fdecec',
  mediumText: '#92400e',
  mediumBg: '#fff6e0',
  lowText: '#4338ca',
  lowBg: '#eef2ff',
} as const

const PRIORITY_ORDER: Priority[] = ['high', 'medium', 'low']

const PDF_UNICODE_FIXES: Array<[RegExp, string]> = [
  [/[\u2010-\u2015\u2212]/g, '-'],
  [/[\u2018\u2019\u201a\u201b\u2032]/g, "'"],
  [/[\u201c\u201d\u201e\u2033]/g, '"'],
  [/\u2026/g, '...'],
  [/\u2022/g, '-'],
  [/\u00a0/g, ' '],
  [/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, ''],
]

function safe(text: string): string {
  return PDF_UNICODE_FIXES.reduce((acc, [pattern, repl]) => acc.replace(pattern, repl), text ?? '')
}

function rgb(hex: string): RGB {
  const clean = hex.replace('#', '')
  return [
    Number.parseInt(clean.slice(0, 2), 16),
    Number.parseInt(clean.slice(2, 4), 16),
    Number.parseInt(clean.slice(4, 6), 16),
  ]
}

function priorityStyle(priority: Priority): { text: string; bg: string } {
  if (priority === 'high') return { text: COLORS.highText, bg: COLORS.highBg }
  if (priority === 'medium') return { text: COLORS.mediumText, bg: COLORS.mediumBg }
  return { text: COLORS.lowText, bg: COLORS.lowBg }
}

export function clarificationPdfFileName(projectTitle: string): string {
  const slug = projectTitle
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/(^-|-$)/g, '')
    .slice(0, 60)
  return `${slug || 'project'}-clarification-questions.pdf`
}

/**
 * Generates a dedicated A4 PDF containing ONLY the client clarification questions
 * grouped by priority, with generous response space after each question.
 */
export function buildClarificationQuestionsPdf(input: {
  projectTitle: string
  clientName?: string
  questions: QuestionItem[]
}): jsPDF {
  const pdf = new jsPDF({ unit: 'pt', format: 'a4', compress: true })
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const marginX = 48
  const contentWidth = pageWidth - marginX * 2
  const topY = 56
  const bottomLimit = pageHeight - 54
  let y = topY

  const setFill = (hex: string) => pdf.setFillColor(...rgb(hex))
  const setDraw = (hex: string) => pdf.setDrawColor(...rgb(hex))
  const setText = (hex: string) => pdf.setTextColor(...rgb(hex))

  function ensureSpace(height: number) {
    if (y + height > bottomLimit) {
      pdf.addPage()
      y = topY
    }
  }

  // Top accent bar
  setFill(COLORS.navy)
  pdf.rect(0, 0, pageWidth, 6, 'F')
  setFill(COLORS.indigo)
  pdf.rect(0, 0, pageWidth * 0.32, 6, 'F')

  y = 42
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(9)
  setText(COLORS.indigo)
  pdf.text('BRIEFREADY', marginX, y, { baseline: 'top' })

  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(8.5)
  setText(COLORS.muted)
  pdf.text(`Generated ${formatLongDate(new Date().toISOString())}`, pageWidth - marginX, y, {
    align: 'right',
    baseline: 'top',
  })
  y += 22

  // Document Title
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(20)
  setText(COLORS.navy)
  pdf.text('Project Clarification Questions', marginX, y, { baseline: 'top' })
  y += 26

  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(12)
  setText(COLORS.body)
  const projectLines = pdf.splitTextToSize(safe(input.projectTitle || 'Project'), contentWidth) as string[]
  for (const line of projectLines) {
    pdf.text(line, marginX, y, { baseline: 'top' })
    y += 16
  }

  if (input.clientName?.trim()) {
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(9.5)
    setText(COLORS.muted)
    pdf.text(safe(`Prepared for: ${input.clientName.trim()}`), marginX, y + 2, { baseline: 'top' })
    y += 16
  }

  y += 8
  setDraw(COLORS.border)
  pdf.setLineWidth(0.7)
  pdf.line(marginX, y, marginX + contentWidth, y)
  y += 14

  // Short professional introduction
  const intro =
    'Thank you for sharing your project requirements with us. To help us finalize the scope and proceed smoothly with development, please share your responses to the clarification questions below.'
  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(9.5)
  setText(COLORS.body)
  const introLines = pdf.splitTextToSize(safe(intro), contentWidth) as string[]
  for (const line of introLines) {
    pdf.text(line, marginX, y, { baseline: 'top' })
    y += 14
  }
  y += 14

  if (input.questions.length === 0) {
    pdf.setFont('helvetica', 'italic')
    pdf.setFontSize(9.5)
    setText(COLORS.muted)
    pdf.text('No pending clarification questions at this time.', marginX, y, { baseline: 'top' })
    y += 20
  } else {
    for (const priority of PRIORITY_ORDER) {
      const group = input.questions.filter((item) => item.priority === priority)
      if (!group.length) continue

      const ps = priorityStyle(priority)
      ensureSpace(44)

      // Priority group heading pill
      const badgeLabel = `${PRIORITY_LABELS[priority].toUpperCase()} PRIORITY (${group.length})`
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(8)
      const bw = pdf.getTextWidth(badgeLabel) + 14
      setFill(ps.bg)
      pdf.roundedRect(marginX, y, bw, 17, 3, 3, 'F')
      setText(ps.text)
      pdf.text(badgeLabel, marginX + 7, y + 4.5, { baseline: 'top' })
      y += 26

      group.forEach((item, idx) => {
        pdf.setFont('helvetica', 'bold')
        pdf.setFontSize(10)
        const qLines = pdf.splitTextToSize(safe(`${idx + 1}. ${item.question}`), contentWidth - 8) as string[]
        const blockHeight = qLines.length * 14.5 + 62
        ensureSpace(blockHeight)

        // Subtle left accent bar for the question
        setFill(ps.text)
        pdf.rect(marginX, y, 2.2, qLines.length * 14.5, 'F')

        pdf.setFont('helvetica', 'bold')
        pdf.setFontSize(10)
        setText(COLORS.navy)
        for (const line of qLines) {
          pdf.text(line, marginX + 10, y, { baseline: 'top' })
          y += 14.5
        }
        y += 6

        // Blank response area with subtle lines for client answers
        pdf.setFont('helvetica', 'normal')
        pdf.setFontSize(8)
        setText(COLORS.muted)
        pdf.text('Response:', marginX + 10, y, { baseline: 'top' })
        y += 16

        setDraw(COLORS.line)
        pdf.setLineWidth(0.5)
        for (let r = 0; r < 2; r += 1) {
          pdf.line(marginX + 10, y, marginX + contentWidth, y)
          y += 18
        }
        y += 8
      })

      y += 6
    }
  }

  // Closing thank-you note
  ensureSpace(46)
  setDraw(COLORS.border)
  pdf.setLineWidth(0.6)
  pdf.line(marginX, y, marginX + contentWidth, y)
  y += 12

  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(9.2)
  setText(COLORS.body)
  const closing =
    'Thank you for your time and cooperation. Please feel free to include any additional details or references that would be helpful.'
  const closingLines = pdf.splitTextToSize(safe(closing), contentWidth) as string[]
  for (const line of closingLines) {
    ensureSpace(14)
    pdf.text(line, marginX, y, { baseline: 'top' })
    y += 14
  }

  // Page numbers
  const totalPages = pdf.getNumberOfPages()
  for (let p = 1; p <= totalPages; p += 1) {
    pdf.setPage(p)
    setDraw(COLORS.border)
    pdf.setLineWidth(0.5)
    pdf.line(marginX, pageHeight - 36, pageWidth - marginX, pageHeight - 36)
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(8)
    setText(COLORS.muted)
    pdf.text('BriefReady · Project Clarification Questions', marginX, pageHeight - 25, { baseline: 'top' })
    pdf.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 25, {
      align: 'right',
      baseline: 'top',
    })
  }

  return pdf
}
