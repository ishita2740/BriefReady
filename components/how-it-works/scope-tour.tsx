'use client'

import { useState, type KeyboardEvent } from 'react'
import { AnimatePresence, MotionConfig, motion } from 'framer-motion'
import {
  BadgeCheck,
  Check,
  ClipboardCheck,
  FileOutput,
  FolderKanban,
  ListFilter,
  Quote,
  ScanSearch,
  type LucideIcon,
} from 'lucide-react'
import { PriorityBadge, StatusPill } from '@/components/brief-badges'
import { useInView } from '@/lib/client/use-in-view'
import { cn } from '@/lib/utils'

type StageId = 'scan' | 'capture' | 'organize' | 'prioritize' | 'explain'

type Stage = {
  id: StageId
  letter: string
  title: string
  short: string
  explanation: string
  output: string
  icon: LucideIcon
}

const STAGES: Stage[] = [
  {
    id: 'scan',
    letter: 'S',
    title: 'Scan',
    short: 'Read the original message.',
    explanation:
      'Treats the pasted message as the single source of truth. Unmentioned platforms, budgets, or features stay unknown.',
    output: 'A neutral title and a clear summary of what was — and was not — stated.',
    icon: ScanSearch,
  },
  {
    id: 'capture',
    letter: 'C',
    title: 'Capture',
    short: 'Verify every requirement.',
    explanation:
      'Every requirement must carry a verbatim quote from the message. Any quote that cannot be found is never shown as confirmed.',
    output: 'Confirmed requirements backed by the client’s exact words.',
    icon: ClipboardCheck,
  },
  {
    id: 'organize',
    letter: 'O',
    title: 'Organize',
    short: 'Find gaps and conflicts.',
    explanation:
      'Sorts vague notes into unclear items, unaddressed choices into missing decisions, and contradictions into side-by-side conflicts.',
    output: 'Structured requirements, gaps, risks, and separate proposed deliverables.',
    icon: FolderKanban,
  },
  {
    id: 'prioritize',
    letter: 'P',
    title: 'Prioritize',
    short: 'Identify what matters first.',
    explanation:
      'Ranks every item High, Medium, or Low so you immediately see what blocks the project versus what can wait.',
    output: 'A prioritised queue of decisions and client clarification questions.',
    icon: ListFilter,
  },
  {
    id: 'explain',
    letter: 'E',
    title: 'Explain & Export',
    short: 'Create the final brief.',
    explanation:
      'Assembles an editable 16-section brief, a delivery checklist, and client-ready questions you can export as PDF or text.',
    output: 'An editable brief, checklist, question list, and clean exports.',
    icon: FileOutput,
  },
]

const EASE = [0.22, 1, 0.36, 1] as const

function StageDemo({ id }: { id: StageId }) {
  if (id === 'scan') {
    return (
      <div className="relative overflow-hidden rounded-xl border border-border bg-white p-4">
        <div
          aria-hidden="true"
          className="hiw-scan-line pointer-events-none absolute inset-x-3 top-2 h-0.5 rounded-full bg-gradient-to-r from-transparent via-primary/70 to-transparent"
        />
        <div className="flex items-center justify-between text-[11px] font-medium text-muted-foreground">
          <span>source_message.txt</span>
          <span className="inline-flex items-center gap-1 rounded-full bg-pale px-2 py-0.5 font-semibold text-primary">
            Scanning
          </span>
        </div>
        <div className="mt-3 space-y-2.5 text-xs leading-relaxed text-foreground/85">
          <p className="rounded-lg bg-surface px-3 py-2">
            “Need an <span className="rounded bg-pale px-1 font-medium text-navy">online store</span> for handmade ceramics…”
          </p>
          <p className="rounded-lg bg-surface px-3 py-2">
            “<span className="rounded bg-pale px-1 font-medium text-navy">Pay by card</span> and manage orders myself.”
          </p>
          <div className="flex items-center gap-2 pt-1">
            <span className="h-2 w-2/5 rounded-full bg-border/80" aria-hidden="true" />
            <span className="rounded-full border border-dashed border-border px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
              Budget: unknown
            </span>
          </div>
        </div>
      </div>
    )
  }

  if (id === 'capture') {
    return (
      <div className="space-y-2.5 rounded-xl border border-border bg-white p-4">
        <div className="rounded-lg border border-status-confirmed-border bg-status-confirmed-bg/70 p-3">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-status-confirmed">
              <Quote className="size-3" aria-hidden="true" />
              Exact match verified
            </span>
            <BadgeCheck className="size-4 text-status-confirmed" aria-hidden="true" />
          </div>
          <p className="mt-1.5 text-xs text-foreground">“people should be able to browse products, pay by card”</p>
        </div>

        <div className="flex items-center justify-between rounded-lg border border-dashed border-border bg-surface/80 px-3 py-2.5 text-xs text-muted-foreground">
          <span className="line-through opacity-75">“Includes mobile app”</span>
          <span className="rounded-full border border-border bg-white px-2 py-0.5 text-[10px] font-semibold">
            Not found · skipped
          </span>
        </div>
      </div>
    )
  }

  if (id === 'organize') {
    return (
      <div className="grid grid-cols-2 gap-2.5 rounded-xl border border-border bg-white p-4">
        {[
          { tone: 'confirmed' as const, label: 'Confirmed', count: '3 items' },
          { tone: 'unclear' as const, label: 'Unclear', count: '1 item' },
          { tone: 'missing' as const, label: 'Missing', count: '2 decisions' },
          { tone: 'conflict' as const, label: 'Conflict', count: '1 clash' },
        ].map((bucket) => (
          <div key={bucket.label} className="rounded-lg border border-border/80 bg-surface/65 p-2.5">
            <StatusPill tone={bucket.tone} className="text-[10px]">
              {bucket.label}
            </StatusPill>
            <p className="mt-2 font-heading text-sm font-bold text-navy">{bucket.count}</p>
            <div className="mt-1.5 h-1.5 w-3/4 rounded-full bg-border/80" aria-hidden="true" />
          </div>
        ))}
      </div>
    )
  }

  if (id === 'prioritize') {
    const rows = [
      { priority: 'high' as const, title: 'Confirm launch budget & scope' },
      { priority: 'medium' as const, title: 'Define “modern” design references' },
      { priority: 'low' as const, title: 'Preferred image gallery layout' },
    ]
    return (
      <div className="space-y-2 rounded-xl border border-border bg-white p-4">
        {rows.map((row, idx) => (
          <div
            key={row.title}
            className="flex items-center justify-between gap-3 rounded-lg border border-border/80 bg-surface/60 px-3 py-2.5"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="flex size-5 shrink-0 items-center justify-center rounded-md bg-white text-[11px] font-bold text-navy ring-1 ring-border">
                {idx + 1}
              </span>
              <span className="truncate text-xs font-medium text-navy">{row.title}</span>
            </div>
            <PriorityBadge priority={row.priority} className="shrink-0" />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="rounded-xl border border-border bg-white p-4">
      <div className="flex items-center justify-between border-b border-border/80 pb-2.5">
        <div>
          <p className="font-heading text-xs font-bold text-navy">Ceramics Store Brief</p>
          <p className="text-[11px] text-muted-foreground">16 sections · editable</p>
        </div>
        <div className="flex items-center gap-1.5">
          <span className="rounded-md border border-border bg-surface px-2 py-0.5 text-[10px] font-semibold text-navy">
            Text
          </span>
          <span className="rounded-md bg-primary px-2 py-0.5 text-[10px] font-semibold text-white">
            PDF
          </span>
        </div>
      </div>
      <div className="mt-3 space-y-2">
        <div className="flex items-center gap-2 text-xs text-foreground">
          <span className="flex size-4 items-center justify-center rounded-full bg-status-confirmed-bg text-status-confirmed">
            <Check className="size-2.5 stroke-[3]" aria-hidden="true" />
          </span>
          <span>Scope &amp; confirmed requirements</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-foreground">
          <span className="flex size-4 items-center justify-center rounded-full bg-status-confirmed-bg text-status-confirmed">
            <Check className="size-2.5 stroke-[3]" aria-hidden="true" />
          </span>
          <span>Deliverables checklist</span>
        </div>
        <div className="flex items-center gap-2 text-xs text-foreground">
          <span className="flex size-4 items-center justify-center rounded-full bg-pale text-primary">
            <Check className="size-2.5 stroke-[3]" aria-hidden="true" />
          </span>
          <span>Prioritised client questions</span>
        </div>
      </div>
    </div>
  )
}

export function ScopeTour() {
  const { ref, inView } = useInView<HTMLDivElement>(0.12)
  const [activeIndex, setActiveIndex] = useState(0)
  const activeStage = STAGES[activeIndex]
  const ActiveIcon = activeStage.icon
  const progressPercent = (activeIndex / (STAGES.length - 1)) * 100

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, index: number, prefix: string) => {
    let nextIndex = index
    if (event.key === 'ArrowRight' || event.key === 'ArrowDown') {
      nextIndex = (index + 1) % STAGES.length
    } else if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
      nextIndex = (index - 1 + STAGES.length) % STAGES.length
    } else if (event.key === 'Home') {
      nextIndex = 0
    } else if (event.key === 'End') {
      nextIndex = STAGES.length - 1
    } else {
      return
    }
    event.preventDefault()
    setActiveIndex(nextIndex)
    document.getElementById(`${prefix}${STAGES[nextIndex].id}`)?.focus()
  }

  return (
    <MotionConfig reducedMotion="user">
      <section aria-labelledby="passes-heading" className="overflow-x-clip border-b border-border/70 bg-white">
        <div className="mx-auto w-full max-w-6xl px-5 py-14 md:px-8 md:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow text-primary">How it works</p>
            <h2
              id="passes-heading"
              className="mt-2.5 font-heading text-2xl font-bold tracking-tight text-navy text-balance md:text-3xl"
            >
              The S.C.O.P.E. method
            </h2>
            <p className="mt-2 text-base text-muted-foreground">Five passes. One clearer project brief.</p>
          </div>

          <div ref={ref} className="mt-10 md:mt-12">
            {/* Desktop horizontal connected stages */}
            <div className="relative hidden lg:block">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-6 right-[10%] left-[10%] h-[3px] overflow-hidden rounded-full bg-border"
              >
                <motion.span
                  className="block h-full rounded-full bg-gradient-to-r from-sky to-primary"
                  initial={{ width: '0%' }}
                  animate={{ width: inView ? `${progressPercent}%` : '0%' }}
                  transition={{ duration: 0.45, ease: EASE }}
                />
                {inView && (
                  <span className="hiw-flow-track absolute inset-y-0 left-0 w-1/4 rounded-full bg-gradient-to-r from-transparent via-primary/70 to-transparent" />
                )}
              </div>

              <div role="tablist" aria-label="S.C.O.P.E. method stages" className="relative z-10 grid grid-cols-5 gap-3">
                {STAGES.map((stage, index) => {
                  const isActive = index === activeIndex
                  const isPassed = index < activeIndex
                  return (
                    <motion.button
                      key={stage.id}
                      id={`scope-tab-${stage.id}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls="scope-demo-panel"
                      tabIndex={isActive ? 0 : -1}
                      onClick={() => setActiveIndex(index)}
                      onKeyDown={(event) => handleKeyDown(event, index, 'scope-tab-')}
                      initial={{ opacity: 0, y: 12 }}
                      animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
                      transition={{ duration: 0.4, delay: index * 0.08, ease: EASE }}
                      className="group flex flex-col items-center rounded-2xl p-2 text-center outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
                    >
                      <span
                        className={cn(
                          'flex size-12 items-center justify-center rounded-full border-2 font-heading text-lg font-extrabold transition-all duration-200',
                          isActive
                            ? 'scale-105 border-primary bg-primary text-white shadow-[0_12px_26px_-12px_rgba(8,117,232,0.85)]'
                            : isPassed
                              ? 'border-sky bg-pale text-primary'
                              : 'border-border bg-white text-navy group-hover:border-sky group-hover:bg-pale/70 group-hover:text-primary',
                        )}
                      >
                        {stage.letter}
                      </span>
                      <span
                        className={cn(
                          'mt-3 font-heading text-sm font-bold transition-colors',
                          isActive ? 'text-primary' : 'text-navy group-hover:text-primary',
                        )}
                      >
                        {stage.title}
                      </span>
                      <span className="mt-1 text-xs leading-snug text-muted-foreground">{stage.short}</span>
                    </motion.button>
                  )
                })}
              </div>
            </div>

            {/* Mobile & tablet vertical connected timeline */}
            <div className="relative lg:hidden">
              <div
                aria-hidden="true"
                className="pointer-events-none absolute top-5 bottom-5 left-5 w-[2px] -translate-x-1/2 rounded-full bg-border"
              >
                <motion.span
                  className="block w-full rounded-full bg-gradient-to-b from-sky to-primary"
                  initial={{ height: '0%' }}
                  animate={{ height: inView ? `${progressPercent}%` : '0%' }}
                  transition={{ duration: 0.4, ease: EASE }}
                />
              </div>

              <div role="tablist" aria-label="S.C.O.P.E. method stages" className="relative z-10 space-y-2">
                {STAGES.map((stage, index) => {
                  const isActive = index === activeIndex
                  const isPassed = index < activeIndex
                  return (
                    <button
                      key={stage.id}
                      id={`scope-tab-mobile-${stage.id}`}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      aria-controls="scope-demo-panel"
                      tabIndex={isActive ? 0 : -1}
                      onClick={() => setActiveIndex(index)}
                      onKeyDown={(event) => handleKeyDown(event, index, 'scope-tab-mobile-')}
                      className={cn(
                        'flex w-full items-center gap-3.5 rounded-2xl border p-3 text-left transition-all duration-200 outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                        isActive
                          ? 'border-sky/50 bg-pale/55 shadow-[0_8px_20px_-14px_rgba(8,117,232,0.45)]'
                          : 'border-transparent hover:bg-surface',
                      )}
                    >
                      <span
                        className={cn(
                          'flex size-10 shrink-0 items-center justify-center rounded-full border-2 font-heading text-base font-extrabold transition-colors',
                          isActive
                            ? 'border-primary bg-primary text-white'
                            : isPassed
                              ? 'border-sky bg-pale text-primary'
                              : 'border-border bg-white text-navy',
                        )}
                      >
                        {stage.letter}
                      </span>
                      <span className="min-w-0">
                        <span
                          className={cn(
                            'block font-heading text-sm font-bold',
                            isActive ? 'text-primary' : 'text-navy',
                          )}
                        >
                          {stage.title}
                        </span>
                        <span className="block text-xs text-muted-foreground">{stage.short}</span>
                      </span>
                    </button>
                  )
                })}
              </div>
            </div>

            {/* Interactive Demonstration Panel */}
            <div
              id="scope-demo-panel"
              role="tabpanel"
              aria-labelledby={`scope-tab-${activeStage.id}`}
              className="mt-7 overflow-hidden rounded-2xl border border-sky/30 bg-surface p-5 shadow-[0_18px_42px_-26px_rgba(9,47,104,0.2)] sm:p-6 md:p-8"
            >
              <AnimatePresence mode="wait" initial={false}>
                <motion.div
                  key={activeStage.id}
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  exit={{ opacity: 0, y: -8 }}
                  transition={{ duration: 0.24, ease: EASE }}
                  className="grid items-center gap-6 md:grid-cols-[1.05fr_0.95fr] md:gap-8"
                >
                  <div>
                    <div className="inline-flex items-center gap-2 rounded-full border border-sky/35 bg-white px-3 py-1 text-xs font-semibold text-primary">
                      <ActiveIcon className="size-3.5" aria-hidden="true" />
                      Step {activeIndex + 1} of 5 · {activeStage.letter}
                    </div>
                    <h3 className="mt-3.5 font-heading text-xl font-bold text-navy sm:text-2xl">
                      {activeStage.title}
                    </h3>
                    <p className="mt-2 text-sm leading-relaxed text-foreground/85 sm:text-[15px]">
                      {activeStage.explanation}
                    </p>
                    <p className="mt-4 flex items-start gap-2 rounded-xl border border-border bg-white px-3.5 py-2.5 text-xs leading-relaxed text-muted-foreground sm:text-[13px]">
                      <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                      <span>
                        <span className="font-semibold text-navy">Output: </span>
                        {activeStage.output}
                      </span>
                    </p>
                  </div>

                  <div>
                    <StageDemo id={activeStage.id} />
                  </div>
                </motion.div>
              </AnimatePresence>
            </div>
          </div>
        </div>
      </section>
    </MotionConfig>
  )
}
