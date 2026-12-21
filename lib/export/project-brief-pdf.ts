import { jsPDF } from 'jspdf'
import { derivePendingDecisions, type ProjectBriefDoc } from '@/lib/brief/document'
import { formatLongDate } from '@/lib/export/report'
import { PRIORITY_LABELS, type BriefRecord, type Priority } from '@/lib/types'

type RGB = [number, number, number]

const PALETTE = {
  navy: '#092f68',
  body: '#1e293b',
  muted: '#5a6d85',
  lightMuted: '#8596ab',
  border: '#dce6f2',
  surface: '#f5f8fc',
  white: '#ffffff',
  // Section accents
  s01: '#0875e8', // Blue
  s02: '#4f46e5', // Indigo
  s03: '#0d9488', // Teal
  s04: '#d97706', // Amber
  s05: '#7c3aed', // Purple
  s06: '#15803d', // Green
  s07: '#475569', // Slate/Blue
  // Status badges
  confirmedText: '#14653c',
  confirmedBg: '#e9f8ef',
  unclearText: '#92400e',
  unclearBg: '#fff6e0',
  missingText: '#991b1b',
  missingBg: '#fdecec',
  proposedText: '#0875e8',
  proposedBg: '#eaf3ff',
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

const PRIORITY_ORDER: Priority[] = ['high', 'medium', 'low']

function priorityStyle(priority: Priority): { text: string; bg: string } {
  if (priority === 'high') return { text: PALETTE.missingText, bg: PALETTE.missingBg }
  if (priority === 'medium') return { text: PALETTE.unclearText, bg: PALETTE.unclearBg }
  return { text: PALETTE.proposedText, bg: PALETTE.proposedBg }
}

/**
 * Generates a polished, editorial multi-page A4 Project Brief PDF
 * directly from the current (edited) ProjectBriefDoc.
 * Never includes internal LLM model names.
 */
export function buildProjectBriefPdf(
  brief: BriefRecord,
  docData: ProjectBriefDoc,
  title: string,
): jsPDF {
  const pdf = new jsPDF({ unit: 'pt', format: 'a4', compress: true })
  const pageWidth = pdf.internal.pageSize.getWidth()
  const pageHeight = pdf.internal.pageSize.getHeight()
  const marginX = 44
  const contentWidth = pageWidth - marginX * 2
  const topY = 58
  const bottomLimit = pageHeight - 48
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

  function sectionHeader(num: string, label: string, accent: string, subtitle?: string) {
    ensureSpace(52)
    y += 12
    // Accent marker pill
    setFill(accent)
    pdf.roundedRect(marginX, y, 24, 14, 3, 3, 'F')
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(7.5)
    setText(PALETTE.white)
    pdf.text(num, marginX + 12, y + 3.5, { align: 'center', baseline: 'top' })

    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(12.5)
    setText(PALETTE.navy)
    pdf.text(safe(label), marginX + 32, y + 1, { baseline: 'top' })
    y += 20

    if (subtitle) {
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(8.2)
      setText(PALETTE.muted)
      pdf.text(safe(subtitle), marginX, y, { baseline: 'top' })
      y += 12
    }

    setDraw(accent)
    pdf.setLineWidth(1.1)
    pdf.line(marginX, y, marginX + 46, y)
    setDraw(PALETTE.border)
    pdf.setLineWidth(0.6)
    pdf.line(marginX + 46, y, marginX + contentWidth, y)
    y += 11
  }

  function subLabel(text: string, accent: string) {
    ensureSpace(22)
    y += 4
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(7.5)
    setText(accent)
    pdf.text(safe(text.toUpperCase()), marginX, y, { baseline: 'top' })
    y += 12
  }

  function mutedEmpty(text: string) {
    ensureSpace(22)
    pdf.setFont('helvetica', 'italic')
    pdf.setFontSize(8.5)
    setText(PALETTE.lightMuted)
    pdf.text(safe(text), marginX + 6, y, { baseline: 'top' })
    y += 16
  }

  function wrappedParagraph(text: string, size = 9, color: string = PALETTE.body, indent = 0, after = 4) {
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(size)
    const lines = pdf.splitTextToSize(safe(text), contentWidth - indent) as string[]
    const lh = size * 1.48
    lines.forEach((line) => {
      ensureSpace(lh)
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(size)
      setText(color)
      pdf.text(line, marginX + indent, y, { baseline: 'top' })
      y += lh
    })
    y += after
  }

  type TableCol = { header: string; width: number }
  function drawTable(
    cols: TableCol[],
    rows: Array<Array<{ text: string; bold?: boolean; muted?: boolean; badge?: { label: string; text: string; bg: string } }>>,
    accent: string,
  ) {
    const padX = 7
    const padY = 6
    const fontSize = 8
    const lineH = 11.2

    const drawHeaderRow = () => {
      ensureSpace(26)
      setFill(PALETTE.surface)
      setDraw(PALETTE.border)
      pdf.setLineWidth(0.6)
      pdf.rect(marginX, y, contentWidth, 20, 'FD')
      // Thin accent top border
      setFill(accent)
      pdf.rect(marginX, y, contentWidth, 1.8, 'F')

      let cx = marginX
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(7.2)
      setText(PALETTE.navy)
      for (const col of cols) {
        pdf.text(safe(col.header.toUpperCase()), cx + padX, y + 7, { baseline: 'top' })
        cx += col.width
      }
      y += 20
    }

    drawHeaderRow()

    for (const row of rows) {
      // Pre-measure row height so a row NEVER splits across a page break.
      const measured = row.map((cell, ci) => {
        const usableW = Math.max(24, cols[ci].width - padX * 2)
        if (cell.badge) {
          return { lines: [] as string[], height: 22 }
        }
        pdf.setFont('helvetica', cell.bold ? 'bold' : 'normal')
        pdf.setFontSize(fontSize)
        const lines = pdf.splitTextToSize(safe(cell.text || '—'), usableW) as string[]
        return { lines, height: Math.max(22, lines.length * lineH + padY * 2) }
      })
      const rowH = Math.max(...measured.map((m) => m.height))

      if (y + rowH > bottomLimit) {
        pdf.addPage()
        y = topY
        drawHeaderRow()
      }

      setFill(PALETTE.white)
      setDraw(PALETTE.border)
      pdf.setLineWidth(0.5)
      pdf.rect(marginX, y, contentWidth, rowH, 'FD')

      let cx = marginX
      row.forEach((cell, ci) => {
        const colW = cols[ci].width
        if (cell.badge) {
          pdf.setFont('helvetica', 'bold')
          pdf.setFontSize(6.6)
          const tw = pdf.getTextWidth(safe(cell.badge.label.toUpperCase()))
          const bw = Math.min(colW - padX * 2, tw + 10)
          setFill(cell.badge.bg)
          pdf.roundedRect(cx + padX, y + 6, bw, 12.5, 2.5, 2.5, 'F')
          setText(cell.badge.text)
          pdf.text(safe(cell.badge.label.toUpperCase()), cx + padX + 5, y + 9.2, { baseline: 'top' })
        } else {
          pdf.setFont('helvetica', cell.bold ? 'bold' : 'normal')
          pdf.setFontSize(fontSize)
          setText(cell.muted ? PALETTE.muted : cell.bold ? PALETTE.navy : PALETTE.body)
          let ty = y + padY
          for (const line of measured[ci].lines) {
            pdf.text(line, cx + padX, ty, { baseline: 'top' })
            ty += lineH
          }
        }
        cx += colW
      })
      y += rowH
    }
    y += 10
  }

  // ── Cover / Executive Header Banner ─────────────────────────────────────────
  setFill(PALETTE.navy)
  pdf.rect(0, 0, pageWidth, 8, 'F')
  setFill(PALETTE.s01)
  pdf.rect(0, 0, pageWidth * 0.34, 8, 'F')

  y = 42
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(9.5)
  setText(PALETTE.s01)
  pdf.text('BRIEFREADY', marginX, y, { baseline: 'top' })

  pdf.setFont('helvetica', 'normal')
  pdf.setFontSize(8.2)
  setText(PALETTE.muted)
  pdf.text(`Version v${docData.docVersion}.0  |  Prepared ${formatLongDate(new Date().toISOString())}`, pageWidth - marginX, y + 1, {
    align: 'right',
    baseline: 'top',
  })
  y += 22

  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(22)
  setText(PALETTE.navy)
  const titleLines = pdf.splitTextToSize(safe(title || 'Project Brief'), contentWidth) as string[]
  for (const line of titleLines) {
    pdf.text(line, marginX, y, { baseline: 'top' })
    y += 27
  }

  if (docData.clientName.trim()) {
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(9.5)
    setText(PALETTE.muted)
    pdf.text(safe(`Prepared for: ${docData.clientName.trim()}`), marginX, y, { baseline: 'top' })
    y += 15
  }

  // Subtle summary metrics strip
  y += 4
  const pending = derivePendingDecisions(docData)
  const stripGap = 8
  const stripW = (contentWidth - stripGap * 3) / 4
  const stripItems = [
    { label: 'CONFIRMED', val: String(docData.scope.confirmed.length), color: PALETTE.confirmedText, bg: PALETTE.confirmedBg },
    { label: 'UNCLEAR', val: String(docData.scope.unclear.length), color: PALETTE.unclearText, bg: PALETTE.unclearBg },
    { label: 'MISSING', val: String(docData.scope.missing.length), color: PALETTE.missingText, bg: PALETTE.missingBg },
    { label: 'PENDING ITEMS', val: String(pending.length), color: PALETTE.proposedText, bg: PALETTE.proposedBg },
  ]
  stripItems.forEach((item, idx) => {
    const sx = marginX + idx * (stripW + stripGap)
    setFill(item.bg)
    pdf.roundedRect(sx, y, stripW, 38, 4, 4, 'F')
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(14)
    setText(item.color)
    pdf.text(item.val, sx + 10, y + 7, { baseline: 'top' })
    pdf.setFont('helvetica', 'bold')
    pdf.setFontSize(6.5)
    setText(PALETTE.muted)
    pdf.text(item.label, sx + 10, y + 25, { baseline: 'top' })
  })
  y += 50

  // ── SECTION 01: Original Client Request ─────────────────────────────────────
  sectionHeader('01', 'Original Client Request', PALETTE.s01, 'Exact client wording preserved verbatim as the source record.')
  const quoteLines = (() => {
    pdf.setFont('helvetica', 'italic')
    pdf.setFontSize(8.8)
    return pdf.splitTextToSize(safe(brief.originalRequest), contentWidth - 28) as string[]
  })()
  const boxPad = 12
  const boxLineH = 13.2
  const boxH = Math.max(36, quoteLines.length * boxLineH + boxPad * 2)
  if (y + boxH <= bottomLimit) {
    setFill(PALETTE.surface)
    setDraw(PALETTE.border)
    pdf.setLineWidth(0.6)
    pdf.roundedRect(marginX, y, contentWidth, boxH, 4, 4, 'FD')
    setFill(PALETTE.s01)
    pdf.rect(marginX, y, 3, boxH, 'F')
    pdf.setFont('helvetica', 'italic')
    pdf.setFontSize(8.8)
    setText(PALETTE.body)
    let qy = y + boxPad
    for (const line of quoteLines) {
      pdf.text(line, marginX + 14, qy, { baseline: 'top' })
      qy += boxLineH
    }
    y += boxH + 10
  } else {
    wrappedParagraph(brief.originalRequest, 8.8, PALETTE.body, 12, 8)
  }

  // ── SECTION 02: Project Overview ────────────────────────────────────────────
  sectionHeader('02', 'Project Overview', PALETTE.s02, 'Concise summary of project intent and expected outcome.')
  const overviewFields = [
    { label: 'What the client wants to build', text: docData.overview.whatToBuild },
    { label: 'Primary project objective', text: docData.overview.primaryObjective },
    { label: 'Intended outcome', text: docData.overview.intendedOutcome },
  ]
  for (const field of overviewFields) {
    subLabel(field.label, PALETTE.s02)
    wrappedParagraph(field.text || 'To be confirmed with the client.', 9, PALETTE.body, 0, 4)
  }

  // ── SECTION 03: Scope of Work ───────────────────────────────────────────────
  sectionHeader('03', 'Scope of Work', PALETTE.s03, 'Structured breakdown distinguishing confirmed facts, unclear items, and missing decisions.')

  subLabel(`A. Confirmed Requirements (${docData.scope.confirmed.length})`, PALETTE.confirmedText)
  if (!docData.scope.confirmed.length) {
    mutedEmpty('No confirmed requirements have been recorded yet.')
  } else {
    drawTable(
      [
        { header: 'Requirement', width: contentWidth * 0.27 },
        { header: 'Description', width: contentWidth * 0.36 },
        { header: 'Supporting Client Quote', width: contentWidth * 0.37 },
      ],
      docData.scope.confirmed.map((item) => [
        { text: item.title, bold: true },
        { text: item.description || '—' },
        { text: item.quote ? `"${item.quote}"` : '—', muted: true },
      ]),
      PALETTE.confirmedText,
    )
  }

  subLabel(`B. Unclear Requirements (${docData.scope.unclear.length})`, PALETTE.unclearText)
  if (!docData.scope.unclear.length) {
    mutedEmpty('No unclear requirements flagged.')
  } else {
    drawTable(
      [
        { header: 'Requirement', width: contentWidth * 0.24 },
        { header: 'What Needs Clarification', width: contentWidth * 0.33 },
        { header: 'Suggested Clarification', width: contentWidth * 0.29 },
        { header: 'Priority', width: contentWidth * 0.14 },
      ],
      docData.scope.unclear.map((item) => [
        { text: item.title, bold: true },
        { text: item.whatNeedsClarification || '—' },
        { text: item.suggestedClarification || '—', muted: true },
        { text: '', badge: { label: PRIORITY_LABELS[item.priority], ...priorityStyle(item.priority) } },
      ]),
      PALETTE.unclearText,
    )
  }

  subLabel(`C. Missing Decisions (${docData.scope.missing.length})`, PALETTE.missingText)
  if (!docData.scope.missing.length) {
    mutedEmpty('No missing decisions recorded.')
  } else {
    drawTable(
      [
        { header: 'Decision', width: contentWidth * 0.24 },
        { header: 'What Is Missing', width: contentWidth * 0.31 },
        { header: 'Why It Matters', width: contentWidth * 0.31 },
        { header: 'Priority', width: contentWidth * 0.14 },
      ],
      docData.scope.missing.map((item) => [
        { text: item.title, bold: true },
        { text: item.description || '—' },
        { text: item.whyItMatters || '—', muted: true },
        { text: '', badge: { label: PRIORITY_LABELS[item.priority], ...priorityStyle(item.priority) } },
      ]),
      PALETTE.missingText,
    )
  }

  // ── SECTION 04: Project Timeline ────────────────────────────────────────────
  sectionHeader('04', 'Project Timeline', PALETTE.s05, 'Confirmed deadlines remain separate from pending or proposed milestones.')
  ensureSpace(34)
  setFill(PALETTE.surface)
  setDraw(PALETTE.border)
  pdf.setLineWidth(0.6)
  pdf.roundedRect(marginX, y, contentWidth, 28, 4, 4, 'FD')
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(7.5)
  setText(PALETTE.s05)
  pdf.text('CLIENT-SPECIFIED DEADLINE', marginX + 10, y + 6, { baseline: 'top' })
  pdf.setFont('helvetica', 'bold')
  pdf.setFontSize(9.2)
  setText(PALETTE.navy)
  pdf.text(safe(docData.timeline.clientDeadline || 'To be confirmed with the client'), marginX + 10, y + 16, {
    baseline: 'top',
  })
  y += 38

  if (!docData.timeline.milestones.length) {
    mutedEmpty('No milestones recorded.')
  } else {
    for (let i = 0; i < docData.timeline.milestones.length; i += 1) {
      const m = docData.timeline.milestones[i]
      ensureSpace(36)
      const dotColor =
        m.status === 'confirmed'
          ? PALETTE.confirmedText
          : m.status === 'pending'
            ? PALETTE.missingText
            : PALETTE.proposedText
      const statusLabel =
        m.status === 'confirmed'
          ? 'CONFIRMED'
          : m.status === 'pending'
            ? 'PENDING DECISION'
            : 'PROPOSED SUGGESTION'
      const statusBg =
        m.status === 'confirmed'
          ? PALETTE.confirmedBg
          : m.status === 'pending'
            ? PALETTE.missingBg
            : PALETTE.proposedBg

      if (i < docData.timeline.milestones.length - 1) {
        setDraw(PALETTE.border)
        pdf.setLineWidth(1.2)
        pdf.line(marginX + 9, y + 10, marginX + 9, y + 36)
      }
      setFill(dotColor)
      pdf.circle(marginX + 9, y + 7, 3.8, 'F')

      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(9.2)
      setText(PALETTE.navy)
      pdf.text(safe(m.title), marginX + 22, y + 2, { baseline: 'top' })

      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(6.5)
      const bw = pdf.getTextWidth(statusLabel) + 10
      setFill(statusBg)
      pdf.roundedRect(marginX + contentWidth - bw, y + 1, bw, 12, 2.5, 2.5, 'F')
      setText(dotColor)
      pdf.text(statusLabel, marginX + contentWidth - bw + 5, y + 4, { baseline: 'top' })

      y += 14
      pdf.setFont('helvetica', 'normal')
      pdf.setFontSize(8)
      setText(PALETTE.muted)
      const meta = [m.timing, m.notes].filter(Boolean).join(' · ')
      if (meta) {
        const lines = pdf.splitTextToSize(safe(meta), contentWidth - 26) as string[]
        lines.forEach((line) => {
          ensureSpace(11)
          pdf.text(line, marginX + 22, y, { baseline: 'top' })
          y += 11
        })
      }
      y += 9
    }
  }

  // ── SECTION 05: Deliverables & Expected Outcomes ────────────────────────────
  sectionHeader('05', 'Deliverables & Expected Outcomes', PALETTE.s06, 'Proposed deliverables always require explicit client approval.')

  subLabel(`A. Confirmed Deliverables (${docData.deliverables.confirmed.length})`, PALETTE.confirmedText)
  if (!docData.deliverables.confirmed.length) {
    mutedEmpty('No confirmed deliverables specified.')
  } else {
    drawTable(
      [
        { header: 'Deliverable', width: contentWidth * 0.28 },
        { header: 'Description', width: contentWidth * 0.36 },
        { header: 'Source', width: contentWidth * 0.22 },
        { header: 'Status', width: contentWidth * 0.14 },
      ],
      docData.deliverables.confirmed.map((d) => [
        { text: d.title, bold: true },
        { text: d.description || '—' },
        { text: d.sourceOrReason || '—', muted: true },
        {
          text: '',
          badge: {
            label: d.status === 'confirmed' ? 'Confirmed' : d.status === 'pending' ? 'Pending' : 'Proposed',
            text:
              d.status === 'confirmed'
                ? PALETTE.confirmedText
                : d.status === 'pending'
                  ? PALETTE.unclearText
                  : PALETTE.proposedText,
            bg:
              d.status === 'confirmed'
                ? PALETTE.confirmedBg
                : d.status === 'pending'
                  ? PALETTE.unclearBg
                  : PALETTE.proposedBg,
          },
        },
      ]),
      PALETTE.confirmedText,
    )
  }

  subLabel(`B. Proposed Deliverables — Requires Client Approval (${docData.deliverables.proposed.length})`, PALETTE.proposedText)
  if (!docData.deliverables.proposed.length) {
    mutedEmpty('No proposed deliverables listed.')
  } else {
    drawTable(
      [
        { header: 'Deliverable', width: contentWidth * 0.28 },
        { header: 'Description', width: contentWidth * 0.36 },
        { header: 'Reason', width: contentWidth * 0.22 },
        { header: 'Status', width: contentWidth * 0.14 },
      ],
      docData.deliverables.proposed.map((d) => [
        { text: d.title, bold: true },
        { text: d.description || '—' },
        { text: d.sourceOrReason || '—', muted: true },
        {
          text: '',
          badge: {
            label: d.status === 'confirmed' ? 'Confirmed' : d.status === 'pending' ? 'Pending' : 'Proposed',
            text:
              d.status === 'confirmed'
                ? PALETTE.confirmedText
                : d.status === 'pending'
                  ? PALETTE.unclearText
                  : PALETTE.proposedText,
            bg:
              d.status === 'confirmed'
                ? PALETTE.confirmedBg
                : d.status === 'pending'
                  ? PALETTE.unclearBg
                  : PALETTE.proposedBg,
          },
        },
      ]),
      PALETTE.proposedText,
    )
  }

  // ── SECTION 06: Dependencies & Required Resources ───────────────────────────
  sectionHeader('06', 'Dependencies & Required Resources', PALETTE.s07, 'Assets, content, credentials, and access required before development proceeds.')
  if (!docData.dependencies.length) {
    mutedEmpty('No specific dependencies confirmed yet — confirm assets, access, and content with the client.')
  } else {
    drawTable(
      [
        { header: 'Resource', width: contentWidth * 0.24 },
        { header: 'Description', width: contentWidth * 0.38 },
        { header: 'Responsible', width: contentWidth * 0.19 },
        { header: 'Status', width: contentWidth * 0.19 },
      ],
      docData.dependencies.map((dep) => {
        const badge =
          dep.status === 'available'
            ? { label: 'Available', text: PALETTE.confirmedText, bg: PALETTE.confirmedBg }
            : dep.status === 'pending'
              ? { label: 'Pending', text: PALETTE.unclearText, bg: PALETTE.unclearBg }
              : { label: 'To be confirmed', text: PALETTE.s07, bg: PALETTE.surface }
        return [
          { text: dep.name, bold: true },
          { text: dep.description || '—' },
          { text: dep.responsibleParty || 'To be confirmed', muted: true },
          { text: '', badge },
        ]
      }),
      PALETTE.s07,
    )
  }

  // ── Running Headers (Pages 2+) & Footers (All Pages) ────────────────────────
  const totalPages = pdf.getNumberOfPages()
  for (let p = 1; p <= totalPages; p += 1) {
    pdf.setPage(p)
    if (p > 1) {
      setFill(PALETTE.navy)
      pdf.rect(0, 0, pageWidth, 4, 'F')
      pdf.setFont('helvetica', 'bold')
      pdf.setFontSize(7.5)
      setText(PALETTE.s01)
      pdf.text('BRIEFREADY', marginX, 24, { baseline: 'top' })
      pdf.setFont('helvetica', 'normal')
      setText(PALETTE.muted)
      pdf.text(safe(title || 'Project Brief'), pageWidth - marginX, 24, { align: 'right', baseline: 'top' })
      setDraw(PALETTE.border)
      pdf.setLineWidth(0.5)
      pdf.line(marginX, 37, pageWidth - marginX, 37)
    }

    setDraw(PALETTE.border)
    pdf.setLineWidth(0.5)
    pdf.line(marginX, pageHeight - 36, pageWidth - marginX, pageHeight - 36)
    pdf.setFont('helvetica', 'normal')
    pdf.setFontSize(7.5)
    setText(PALETTE.muted)
    pdf.text(
      `BriefReady Project Brief · Version v${docData.docVersion}.0 · Quotes verified against original request.`,
      marginX,
      pageHeight - 26,
      { baseline: 'top' },
    )
    pdf.text(`Page ${p} of ${totalPages}`, pageWidth - marginX, pageHeight - 26, {
      align: 'right',
      baseline: 'top',
    })
  }

  return pdf
}
