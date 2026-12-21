import type { AnalysisResult, BriefGap } from '@/lib/types'

/** Every unresolved item in the analysis, flattened so questions can link back to them. */
export function collectGaps(analysis: AnalysisResult): BriefGap[] {
  return [
    ...analysis.unclearRequirements.map((item) => ({
      id: item.id,
      title: item.title,
      kind: 'unclear' as const,
      priority: item.priority,
    })),
    ...analysis.missingDecisions.map((item) => ({
      id: item.id,
      title: item.title,
      kind: 'missing' as const,
      priority: item.priority,
    })),
    ...analysis.conflicts.map((item) => ({
      id: item.id,
      title: item.title,
      kind: 'conflict' as const,
      // Conflicts always block a decision until the client resolves them.
      priority: 'high' as const,
    })),
  ]
}

export const GAP_KIND_LABELS: Record<BriefGap['kind'], string> = {
  unclear: 'Unclear',
  missing: 'Missing',
  conflict: 'Conflict',
}

export function gapTitleMap(gaps: BriefGap[]) {
  return new Map(gaps.map((gap) => [gap.id, gap.title]))
}
