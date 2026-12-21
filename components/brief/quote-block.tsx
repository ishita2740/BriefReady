'use client'

import { BadgeCheck, LocateFixed } from 'lucide-react'
import { CopyButton } from '@/components/copy-button'
import { cn } from '@/lib/utils'

type QuoteBlockProps = {
  text: string
  verified?: boolean
  onViewSource?: () => void
  className?: string
  compact?: boolean
}

export function QuoteBlock({ text, verified = true, onViewSource, className, compact = false }: QuoteBlockProps) {
  return (
    <div
      className={cn(
        'rounded-xl border border-border/80 bg-surface px-3.5 py-2.5',
        compact && 'px-3 py-2',
        className,
      )}
    >
      <blockquote className="text-sm leading-relaxed text-navy italic">
        <span aria-hidden="true">&ldquo;</span>
        {text}
        <span aria-hidden="true">&rdquo;</span>
      </blockquote>
      <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1.5 text-xs">
        {verified ? (
          <span className="inline-flex items-center gap-1 font-semibold text-status-confirmed">
            <BadgeCheck className="size-3.5" aria-hidden="true" />
            Found in the original request
          </span>
        ) : (
          <span className="inline-flex items-center gap-1 font-semibold text-status-missing">Not verified</span>
        )}
        {onViewSource && (
          <button
            type="button"
            onClick={onViewSource}
            className="inline-flex items-center gap-1 rounded-md font-semibold text-primary transition-colors hover:text-navy focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
          >
            <LocateFixed className="size-3.5" aria-hidden="true" />
            View in message
          </button>
        )}
        <CopyButton text={text} label="Copy quote" toastOnCopy={false} copiedLabel="Quote copied" />
      </div>
    </div>
  )
}
