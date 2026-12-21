import { CATEGORY_LABELS, PRIORITY_LABELS, type Priority, type RequirementCategory } from '@/lib/types'
import { cn } from '@/lib/utils'

const PRIORITY_STYLES: Record<Priority, string> = {
  high: 'border-primary/25 bg-primary/10 text-navy',
  medium: 'border-border bg-surface text-navy',
  low: 'border-border bg-background text-muted-foreground',
}

const PRIORITY_DOT: Record<Priority, string> = {
  high: 'bg-primary',
  medium: 'bg-sky',
  low: 'bg-border',
}

export function PriorityBadge({ priority, className }: { priority: Priority; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase',
        PRIORITY_STYLES[priority],
        className,
      )}
      title={`${PRIORITY_LABELS[priority]} priority`}
    >
      <span className={cn('size-1.5 rounded-full', PRIORITY_DOT[priority])} aria-hidden="true" />
      {PRIORITY_LABELS[priority]}
    </span>
  )
}

export function CategoryBadge({ category, className }: { category: RequirementCategory; className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center rounded-md border border-border bg-background px-1.5 py-0.5 text-[11px] font-medium text-muted-foreground',
        className,
      )}
    >
      {CATEGORY_LABELS[category]}
    </span>
  )
}

export function CountChip({
  label,
  value,
  tone = 'neutral',
  className,
}: {
  label: string
  value: number | string
  tone?: 'neutral' | 'confirmed' | 'unclear' | 'missing' | 'conflict' | 'primary'
  className?: string
}) {
  const tones: Record<string, string> = {
    neutral: 'border-border bg-background text-navy',
    primary: 'border-primary/25 bg-secondary text-navy',
    confirmed: 'border-status-confirmed-border bg-status-confirmed-bg text-status-confirmed',
    unclear: 'border-status-unclear-border bg-status-unclear-bg text-status-unclear',
    missing: 'border-status-missing-border bg-status-missing-bg text-status-missing',
    conflict: 'border-status-conflict-border bg-status-conflict-bg text-status-conflict',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-2 rounded-xl border px-3 py-2 text-sm font-medium',
        tones[tone],
        className,
      )}
    >
      <span className="font-heading text-lg leading-none font-bold tabular-nums">{value}</span>
      {label}
    </span>
  )
}

export function StatusPill({
  tone,
  children,
  className,
}: {
  tone: 'confirmed' | 'unclear' | 'missing' | 'conflict' | 'proposed'
  children: React.ReactNode
  className?: string
}) {
  const tones: Record<string, string> = {
    confirmed: 'border-status-confirmed-border bg-status-confirmed-bg text-status-confirmed',
    unclear: 'border-status-unclear-border bg-status-unclear-bg text-status-unclear',
    missing: 'border-status-missing-border bg-status-missing-bg text-status-missing',
    conflict: 'border-status-conflict-border bg-status-conflict-bg text-status-conflict',
    proposed: 'border-border bg-surface text-muted-foreground',
  }
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-[11px] font-semibold tracking-wide uppercase',
        tones[tone],
        className,
      )}
    >
      {children}
    </span>
  )
}
