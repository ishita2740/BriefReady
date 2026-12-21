'use client'

import { useState } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import { ChevronDown, Quote } from 'lucide-react'
import { CategoryBadge, PriorityBadge, StatusPill } from '@/components/brief-badges'
import { useInView } from '@/lib/client/use-in-view'
import { cn } from '@/lib/utils'

const EASE = [0.22, 1, 0.36, 1] as const

const LABEL_CARDS = [
  {
    id: 'confirmed',
    tone: 'confirmed' as const,
    title: 'Confirmed',
    definition: 'The client explicitly said it, and the exact quotation is verified.',
    example: '“Members should be able to book classes and cancel up to an hour before.”',
    detail: 'Only items backed by a verbatim quote found in the original message count toward confirmed scope.',
    borderHover: 'hover:border-status-confirmed-border',
    surfaceActive: 'border-status-confirmed-border bg-status-confirmed-bg/25',
  },
  {
    id: 'unclear',
    tone: 'unclear' as const,
    title: 'Unclear',
    definition: 'The client mentioned it, but the details need clarification.',
    example: '“It should look modern.”',
    detail: 'BriefReady flags the vague phrasing and suggests specific questions — like style references or brand guidelines.',
    borderHover: 'hover:border-status-unclear-border',
    surfaceActive: 'border-status-unclear-border bg-status-unclear-bg/25',
  },
  {
    id: 'missing',
    tone: 'missing' as const,
    title: 'Missing Decision',
    definition: 'An important project decision was never addressed.',
    example: 'No mention of budget range, hosting, or target platform.',
    detail: 'Rather than guessing, BriefReady keeps critical missing choices visible so you can confirm them before building.',
    borderHover: 'hover:border-status-missing-border',
    surfaceActive: 'border-status-missing-border bg-status-missing-bg/25',
  },
  {
    id: 'conflict',
    tone: 'conflict' as const,
    title: 'Conflict',
    definition: 'Two client statements contradict each other.',
    example: '“Launch next month” vs. “not sure what my budget is yet.”',
    detail: 'Both statements are shown side by side alongside a neutral question to resolve the contradiction.',
    borderHover: 'hover:border-status-conflict-border',
    surfaceActive: 'border-status-conflict-border bg-status-conflict-bg/25',
  },
]

const PRIORITIES = [
  { priority: 'high' as const, meaning: 'Blocks the project.' },
  { priority: 'medium' as const, meaning: 'Important but not blocking.' },
  { priority: 'low' as const, meaning: 'Minor detail.' },
]

export function AnalysisLabelsSection() {
  const { ref, inView } = useInView<HTMLDivElement>(0.1)
  const [expandedId, setExpandedId] = useState<string | null>(null)
  const [hoveredId, setHoveredId] = useState<string | null>(null)

  return (
    <MotionConfig reducedMotion="user">
      <section aria-labelledby="legend-heading" className="overflow-x-clip border-b border-border/70 bg-surface">
        <div className="mx-auto w-full max-w-6xl px-5 py-14 md:px-8 md:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow text-primary">Understanding the analysis</p>
            <h2
              id="legend-heading"
              className="mt-2.5 font-heading text-2xl font-bold tracking-tight text-navy text-balance md:text-3xl"
            >
              Not everything a client says is a requirement.
            </h2>
            <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground sm:text-base">
              Click or hover any label to see how BriefReady handles it.
            </p>
          </div>

          <div ref={ref} className="mt-10 grid gap-4 sm:grid-cols-2">
            {LABEL_CARDS.map((card, index) => {
              const isOpen = expandedId === card.id || hoveredId === card.id
              return (
                <motion.div
                  key={card.id}
                  initial={{ opacity: 0, y: 14 }}
                  animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 14 }}
                  transition={{ duration: 0.42, delay: index * 0.08, ease: EASE }}
                  onMouseEnter={() => setHoveredId(card.id)}
                  onMouseLeave={() => setHoveredId((current) => (current === card.id ? null : current))}
                >
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setExpandedId((current) => (current === card.id ? null : card.id))}
                    className={cn(
                      'flex h-full w-full flex-col rounded-2xl border bg-white p-5 text-left shadow-[0_10px_28px_-20px_rgba(9,47,104,0.18)] transition-all duration-200 outline-none focus-visible:ring-3 focus-visible:ring-ring/50 sm:p-6',
                      isOpen ? card.surfaceActive : cn('border-border', card.borderHover),
                    )}
                  >
                    <div className="flex w-full items-center justify-between gap-3">
                      <StatusPill tone={card.tone}>{card.title}</StatusPill>
                      <ChevronDown
                        className={cn(
                          'size-4 shrink-0 text-muted-foreground transition-transform duration-200',
                          isOpen && 'rotate-180 text-navy',
                        )}
                        aria-hidden="true"
                      />
                    </div>

                    <p className="mt-3.5 text-sm leading-relaxed font-medium text-navy sm:text-[15px]">
                      {card.definition}
                    </p>

                    <p className="mt-3 flex items-start gap-2 rounded-xl border border-border/80 bg-surface/80 px-3 py-2 text-xs leading-relaxed text-muted-foreground">
                      <Quote className="mt-0.5 size-3.5 shrink-0 text-primary/70" aria-hidden="true" />
                      <span>{card.example}</span>
                    </p>

                    <AnimatePresence initial={false}>
                      {isOpen && (
                        <motion.div
                          initial={{ opacity: 0, height: 0 }}
                          animate={{ opacity: 1, height: 'auto' }}
                          exit={{ opacity: 0, height: 0 }}
                          transition={{ duration: 0.22, ease: EASE }}
                          className="overflow-hidden"
                        >
                          <p className="mt-3 border-t border-border/70 pt-3 text-xs leading-relaxed text-foreground/85 sm:text-[13px]">
                            {card.detail}
                          </p>
                        </motion.div>
                      )}
                    </AnimatePresence>
                  </button>
                </motion.div>
              )
            })}
          </div>

          {/* Priority + Deliverable classification strip */}
          <div className="mt-6 grid gap-4 lg:grid-cols-2">
            <div className="rounded-2xl border border-border bg-white p-5">
              <p className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Priority scale
              </p>
              <div className="mt-3 flex flex-col gap-2.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-4">
                {PRIORITIES.map((item) => (
                  <div key={item.priority} className="inline-flex items-center gap-2 text-xs text-foreground/85">
                    <PriorityBadge priority={item.priority} />
                    <span>{item.meaning}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="rounded-2xl border border-border bg-white p-5">
              <p className="text-xs font-semibold tracking-[0.12em] text-muted-foreground uppercase">
                Deliverable labels
              </p>
              <div className="mt-3 flex flex-wrap items-center gap-2">
                <StatusPill tone="confirmed">Confirmed deliverable</StatusPill>
                <StatusPill tone="proposed">Proposed — needs approval</StatusPill>
                <CategoryBadge category="non-functional" />
              </div>
              <p className="mt-2.5 text-xs leading-relaxed text-muted-foreground">
                Confirmed deliverables come straight from the client. Proposed items are suggestions kept separate until approved.
              </p>
            </div>
          </div>
        </div>
      </section>
    </MotionConfig>
  )
}
