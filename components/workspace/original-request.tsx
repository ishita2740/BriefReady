'use client'

import type { Ref } from 'react'

export type HighlightRange = { start: number; end: number; id: string }

export function HighlightedRequest({
  text,
  highlight,
  markRef,
}: {
  text: string
  highlight: HighlightRange | null
  markRef?: Ref<HTMLElement>
}) {
  const valid =
    highlight !== null &&
    highlight.start >= 0 &&
    highlight.end <= text.length &&
    highlight.start < highlight.end

  if (!valid || !highlight) {
    return <>{text}</>
  }

  const before = text.slice(0, highlight.start)
  const match = text.slice(highlight.start, highlight.end)
  const after = text.slice(highlight.end)

  return (
    <>
      {before}
      <mark
        ref={markRef}
        className="highlight-quote whitespace-pre-wrap"
        data-testid="source-highlight"
        key={highlight.id}
      >
        {match}
      </mark>
      {after}
    </>
  )
}
