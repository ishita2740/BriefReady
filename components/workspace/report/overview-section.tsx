'use client'

import { useEffect, useState, type RefObject } from 'react'
import { motion } from 'framer-motion'
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  HelpCircle,
  MessageSquare,
} from 'lucide-react'
import { CopyButton } from '@/components/copy-button'
import { HighlightedRequest, type HighlightRange } from '@/components/workspace/original-request'
import { READINESS_STATUS_LABELS } from '@/lib/ai/readiness'
import type { BriefRecord, BuildReadiness, ReadinessStatus } from '@/lib/types'
import { cn } from '@/lib/utils'

type KpiTarget = 'confirmed' | 'unclear' | 'missing' | 'questions'

type OverviewSectionProps = {
  brief: BriefRecord
  verifiedConfirmedCount: number
  questionCount: number
  highlight: HighlightRange | null
  markRef: RefObject<HTMLElement | null>
  onNavigateKpi: (target: KpiTarget) => void
}

const EASE = [0.22, 1, 0.36, 1] as const

const READINESS_STYLES: Record<
  ReadinessStatus,
  { badge: string; stroke: string }
> = {
  ready_to_build: {
    badge: 'border-teal-200/80 bg-teal-50 text-teal-700',
    stroke: '#0D9488',
  },
  ready_with_dependencies: {
    badge: 'border-amber-200/80 bg-amber-50 text-amber-800',
    stroke: '#D97706',
  },
  not_ready_to_build: {
    badge: 'border-red-200/80 bg-red-50 text-red-700',
    stroke: '#DC2626',
  },
}

function AnimatedNumber({ value }: { value: number }) {
  const [display, setDisplay] = useState(0)

  useEffect(() => {
    if (typeof window === 'undefined') {
      setDisplay(value)
      return
    }
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches
    if (reduced || value === 0) {
      setDisplay(value)
      return
    }
    const duration = 520
    const start = performance.now()
    let rafId = 0

    const tick = (now: number) => {
      const progress = Math.min(1, (now - start) / duration)
      const eased = 1 - Math.pow(1 - progress, 3)
      setDisplay(Math.round(eased * value))
      if (progress < 1) rafId = window.requestAnimationFrame(tick)
    }

    rafId = window.requestAnimationFrame(tick)
    return () => window.cancelAnimationFrame(rafId)
  }, [value])

  return <>{display}</>
}

function BuildReadinessSection({ readiness }: { readiness?: BuildReadiness }) {
  if (!readiness) {
    return (
      <section className="rounded-2xl border border-slate-200/80 bg-white p-6 sm:p-8">
        <h2 className="font-heading text-lg font-bold text-slate-900">Build Readiness</h2>
        <p className="mt-2 text-sm text-slate-500">
          Build readiness was not computed for this older brief. Re-analyse the original message to generate a
          weighted readiness score and blocker breakdown.
        </p>
      </section>
    )
  }

  const style = READINESS_STYLES[readiness.status]
  const statusLabel = READINESS_STATUS_LABELS[readiness.status]
  const radius = 46
  const circumference = 2 * Math.PI * radius
  const percent = readiness.score ?? 0
  const targetOffset = circumference - (percent / 100) * circumference

  return (
    <section
      id="build-readiness-panel"
      aria-labelledby="build-readiness-heading"
      className="scroll-mt-52 rounded-2xl border border-slate-200/80 bg-white p-7 md:p-8"
    >
      <div className="grid gap-8 lg:grid-cols-[1fr_1.1fr] lg:gap-12">
        {/* Left: Progress Ring, Status, Explanation & Prerequisite Counts */}
        <div className="flex flex-col justify-between gap-6">
          <div>
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 id="build-readiness-heading" className="font-heading text-lg font-bold text-slate-900">
                Build Readiness
              </h2>
              <span className={cn('rounded-full border px-2.5 py-0.5 text-[11px] font-semibold', style.badge)}>
                {statusLabel}
              </span>
            </div>

            <div className="mt-5 flex flex-col items-start gap-5 sm:flex-row sm:items-center">
              <div className="relative flex size-28 shrink-0 items-center justify-center">
                <svg viewBox="0 0 112 112" className="size-full -rotate-90" aria-hidden="true">
                  <circle cx="56" cy="56" r={radius} fill="none" stroke="#F1F5F9" strokeWidth="9" />
                  {readiness.score !== null && (
                    <motion.circle
                      cx="56"
                      cy="56"
                      r={radius}
                      fill="none"
                      stroke={style.stroke}
                      strokeWidth="9"
                      strokeLinecap="round"
                      strokeDasharray={circumference}
                      initial={{ strokeDashoffset: circumference }}
                      animate={{ strokeDashoffset: targetOffset }}
                      transition={{ duration: 0.85, delay: 0.12, ease: EASE }}
                    />
                  )}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center">
                  <span className="font-heading text-2xl leading-none font-extrabold text-slate-900 tabular-nums">
                    {readiness.score !== null ? (
                      <>
                        <AnimatedNumber value={readiness.score} />%
                      </>
                    ) : (
                      'N/A'
                    )}
                  </span>
                </div>
              </div>

              <div className="min-w-0 flex-1">
                <p className="text-sm leading-relaxed text-slate-600">{readiness.summary}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Right: Critical Blockers (simple clean list with subtle dividers, no nested boxes) */}
        <div className="border-t border-slate-200/80 pt-7 lg:border-t-0 lg:border-l lg:pt-0 lg:pl-12">
          <div className="flex items-center justify-between gap-2">
            <h3 className="font-heading text-sm font-bold tracking-wide text-slate-900 uppercase">
              Critical Blockers
            </h3>
            <span className="text-xs font-semibold text-slate-500 tabular-nums">
              {readiness.blockers.length}
            </span>
          </div>

          {readiness.blockers.length > 0 ? (
            <ul className="mt-4 divide-y divide-slate-200/75">
              {readiness.blockers.slice(0, 5).map((blocker) => (
                <li key={blocker.id} className="py-3.5 first:pt-1 last:pb-1">
                  <div className="flex flex-wrap items-baseline justify-between gap-2">
                    <span className="text-sm font-semibold text-slate-900">{blocker.name}</span>
                    <span
                      className={cn(
                        'text-[11px] font-semibold',
                        blocker.status === 'missing' ? 'text-red-600' : 'text-amber-700',
                      )}
                    >
                      {blocker.status === 'missing' ? 'Missing' : 'Partially Defined'}
                    </span>
                  </div>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600">
                    {blocker.recommendedAction || blocker.reason}
                  </p>
                </li>
              ))}
            </ul>
          ) : (
            <p className="mt-3 text-sm leading-relaxed text-slate-500">
              {readiness.score === null
                ? 'Add more project details so prerequisites can be evaluated.'
                : 'No critical blockers remain. Remaining items are non-blocking dependencies.'}
            </p>
          )}
        </div>
      </div>
    </section>
  )
}

export function OverviewSection({
  brief,
  verifiedConfirmedCount,
  questionCount,
  highlight,
  markRef,
  onNavigateKpi,
}: OverviewSectionProps) {
  const { analysis } = brief
  const isLongMessage = brief.originalRequest.length > 360
  const [expanded, setExpanded] = useState(!isLongMessage)

  useEffect(() => {
    if (highlight) setExpanded(true)
  }, [highlight])

  const verifiedConfirmed = analysis.confirmedRequirements.filter((item) => item.evidence?.verified)
  const featureItems = verifiedConfirmed
    .filter((item) => ['feature', 'functional', 'non-functional', 'technical'].includes(item.category))
    .slice(0, 6)
  const constraintItems = verifiedConfirmed.filter((item) =>
    ['timeline', 'budget', 'constraint', 'platform'].includes(item.category),
  )

  const kpis: Array<{
    key: KpiTarget
    label: string
    value: number
    icon: typeof CheckCircle2
    accent: string
    num: string
  }> = [
    {
      key: 'confirmed',
      label: 'Confirmed',
      value: verifiedConfirmedCount,
      icon: CheckCircle2,
      accent: 'text-teal-600',
      num: 'text-teal-700',
    },
    {
      key: 'unclear',
      label: 'Unclear',
      value: analysis.unclearRequirements.length,
      icon: AlertTriangle,
      accent: 'text-amber-600',
      num: 'text-amber-700',
    },
    {
      key: 'missing',
      label: 'Missing Decisions',
      value: analysis.missingDecisions.length,
      icon: HelpCircle,
      accent: 'text-red-600',
      num: 'text-red-700',
    },
    {
      key: 'questions',
      label: 'Client Questions',
      value: questionCount,
      icon: MessageSquare,
      accent: 'text-indigo-600',
      num: 'text-indigo-600',
    },
  ]

  return (
    <div className="space-y-7 md:space-y-8">
      {/* 1. Four Compact KPI Cards in One Row */}
      <div className="grid grid-cols-2 gap-4 sm:gap-5 lg:grid-cols-4">
        {kpis.map((kpi, idx) => {
          const Icon = kpi.icon
          return (
            <motion.button
              key={kpi.key}
              type="button"
              onClick={() => onNavigateKpi(kpi.key)}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3, delay: idx * 0.04, ease: EASE }}
              className="group flex flex-col justify-between rounded-2xl border border-slate-200/80 bg-white p-5 text-left transition-all duration-150 outline-none hover:-translate-y-0.5 hover:border-slate-300 hover:bg-slate-50/40 focus-visible:ring-2 focus-visible:ring-indigo-400/50"
            >
              <div className="flex w-full items-center justify-between">
                <span className="text-xs font-semibold text-slate-500">{kpi.label}</span>
                <Icon className={cn('size-4 shrink-0', kpi.accent)} aria-hidden="true" />
              </div>
              <div className="mt-3 flex items-baseline justify-between">
                <span className={cn('font-heading text-3xl leading-none font-extrabold tabular-nums', kpi.num)}>
                  <AnimatedNumber value={kpi.value} />
                </span>
                <span className="text-xs font-medium text-slate-400 opacity-0 transition-opacity duration-150 group-hover:opacity-100">
                  View →
                </span>
              </div>
            </motion.button>
          )
        })}
      </div>

      {/* 2. Build Readiness Highlight */}
      <BuildReadinessSection readiness={analysis.buildReadiness} />

      {/* 3. AI Project Summary (clean typography & subtle dividers, no nested card clutter) */}
      <section aria-labelledby="ai-summary-heading" className="rounded-2xl border border-slate-200/80 bg-white p-7 md:p-8">
        <h2 id="ai-summary-heading" className="font-heading text-lg font-bold text-slate-900">
          AI Project Summary
        </h2>

        {analysis.projectOverview && (
          <p className="mt-3 max-w-3xl text-sm leading-relaxed text-slate-600 sm:text-[15px]">
            {analysis.projectOverview}
          </p>
        )}

        <div className="mt-6 grid gap-6 border-t border-slate-200/75 pt-6 md:grid-cols-2 md:gap-10">
          <div>
            <h3 className="text-xs font-bold tracking-wider text-slate-500 uppercase">
              Key Requested Features
            </h3>
            {featureItems.length > 0 ? (
              <ul className="mt-3 space-y-2 text-sm text-slate-700">
                {featureItems.map((item) => (
                  <li key={item.id} className="flex items-start gap-2.5">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-teal-600" aria-hidden="true" />
                    <span>{item.title}</span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2.5 text-sm text-slate-500">
                No specific features were explicitly confirmed in the message.
              </p>
            )}
          </div>

          <div className="border-t border-slate-200/75 pt-6 md:border-t-0 md:border-l md:pt-0 md:pl-10">
            <h3 className="flex items-center gap-1.5 text-xs font-bold tracking-wider text-slate-500 uppercase">
              <CalendarClock className="size-3.5 text-slate-400" aria-hidden="true" />
              Deadlines &amp; Constraints
            </h3>
            {constraintItems.length > 0 ? (
              <ul className="mt-3 space-y-2 text-sm text-slate-700">
                {constraintItems.map((item) => (
                  <li key={item.id} className="flex items-start gap-2.5">
                    <span className="mt-2 size-1.5 shrink-0 rounded-full bg-indigo-500" aria-hidden="true" />
                    <span>
                      <span className="font-medium text-slate-900">{item.title}</span>
                      {item.evidence?.text ? ` — “${item.evidence.text}”` : ''}
                    </span>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="mt-2.5 text-sm text-slate-500">
                No specific deadline, budget, or technical constraint was stated.
              </p>
            )}
          </div>
        </div>
      </section>

      {/* 4. Original Client Request (exact wording preserved) */}
      <section
        id="original-client-request"
        aria-labelledby="original-request-heading"
        className="scroll-mt-52 rounded-2xl border border-slate-200/80 bg-white p-7 md:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 id="original-request-heading" className="font-heading text-base font-bold text-slate-900">
              Original Client Request
            </h2>
            <p className="mt-0.5 text-xs text-slate-500">Exact wording preserved as submitted.</p>
          </div>
          <CopyButton
            variant="outline"
            text={brief.originalRequest}
            label="Copy original message"
            copiedLabel="Original message copied"
          />
        </div>

        <div className="mt-4 rounded-xl bg-slate-50/90 px-4 py-3.5">
          <p
            className={cn(
              'text-sm leading-relaxed whitespace-pre-wrap text-slate-700 sm:text-[15px]',
              isLongMessage && !expanded && 'line-clamp-4',
            )}
          >
            <HighlightedRequest text={brief.originalRequest} highlight={highlight} markRef={markRef} />
          </p>
          {isLongMessage && (
            <button
              type="button"
              onClick={() => setExpanded((prev) => !prev)}
              className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-indigo-600 transition-colors hover:text-indigo-800"
            >
              {expanded ? (
                <>
                  Show less
                  <ChevronUp className="size-3.5" aria-hidden="true" />
                </>
              ) : (
                <>
                  Read full message
                  <ChevronDown className="size-3.5" aria-hidden="true" />
                </>
              )}
            </button>
          )}
        </div>
      </section>
    </div>
  )
}
