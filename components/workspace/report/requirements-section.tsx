'use client'

import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import {
  AlertTriangle,
  CheckCircle2,
  ChevronDown,
  HelpCircle,
  Lightbulb,
  Quote,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { CategoryBadge, PriorityBadge } from '@/components/brief-badges'
import { QuoteBlock } from '@/components/brief/quote-block'
import { CopyButton } from '@/components/copy-button'
import { buildAnalysisText } from '@/lib/export/report'
import type { AnalysisResult, EvidenceQuote, Priority, QuestionItem } from '@/lib/types'
import { cn } from '@/lib/utils'

type RequirementsFocus = 'confirmed' | 'unclear' | 'missing' | null

type RequirementsSectionProps = {
  analysis: AnalysisResult
  title: string
  questions: QuestionItem[]
  focusTarget?: RequirementsFocus
  onViewSource: (quote: EvidenceQuote | undefined, id: string) => void
}

const PRIORITY_ORDER: Priority[] = ['high', 'medium', 'low']
const EASE = [0.22, 1, 0.36, 1] as const

export function RequirementsSection({
  analysis,
  title,
  questions,
  focusTarget,
  onViewSource,
}: RequirementsSectionProps) {
  const [openQuotes, setOpenQuotes] = useState<Set<string>>(new Set())
  const [openUnclearIds, setOpenUnclearIds] = useState<Set<string>>(() => new Set())
  const [openMissingIds, setOpenMissingIds] = useState<Set<string>>(() => new Set())

  useEffect(() => {
    if (!focusTarget) return
    const idMap = {
      confirmed: 'req-confirmed',
      unclear: 'req-unclear',
      missing: 'req-missing',
    }
    const timer = window.setTimeout(() => {
      document.getElementById(idMap[focusTarget])?.scrollIntoView({ behavior: 'smooth', block: 'start' })
    }, 120)
    return () => window.clearTimeout(timer)
  }, [focusTarget])

  const verifiedConfirmed = useMemo(
    () => analysis.confirmedRequirements.filter((item) => item.evidence?.verified),
    [analysis.confirmedRequirements],
  )
  const unverifiedConfirmed = useMemo(
    () => analysis.confirmedRequirements.filter((item) => !item.evidence?.verified),
    [analysis.confirmedRequirements],
  )
  const suggested = analysis.suggestedRequirements ?? []
  const flaggedCount = suggested.length + unverifiedConfirmed.length

  const questionsByGap = useMemo(() => {
    const map = new Map<string, QuestionItem[]>()
    for (const q of questions) {
      for (const gapId of q.relatedGapIds) {
        const list = map.get(gapId) ?? []
        list.push(q)
        map.set(gapId, list)
      }
    }
    return map
  }, [questions])

  const toggleQuote = (id: string) => {
    setOpenQuotes((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleUnclear = (id: string) => {
    setOpenUnclearIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const toggleMissing = (id: string) => {
    setOpenMissingIds((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })
  }

  const allUnclearOpen =
    analysis.unclearRequirements.length > 0 && openUnclearIds.size === analysis.unclearRequirements.length
  const allMissingOpen =
    analysis.missingDecisions.length > 0 && openMissingIds.size === analysis.missingDecisions.length

  return (
    <div id="section-02" className="scroll-mt-52 space-y-7 md:space-y-8">
      <div className="flex justify-end">
        <CopyButton
          variant="outline"
          text={buildAnalysisText(analysis, title)}
          label="Copy analysis"
          copiedLabel="Requirements analysis copied"
        />
      </div>

      {/* 1. Confirmed Requirements (Teal identity, NO priority labels) */}
      <section
        id="req-confirmed"
        aria-labelledby="req-confirmed-heading"
        className="scroll-mt-52 rounded-2xl border border-slate-200/80 bg-white p-7 md:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200/75">
          <div className="flex items-center gap-2.5">
            <CheckCircle2 className="size-4.5 text-teal-600" aria-hidden="true" />
            <h3 id="req-confirmed-heading" className="font-heading text-lg font-bold text-slate-900">
              Confirmed
            </h3>
            <span className="rounded-full border border-teal-200/80 bg-teal-50 px-2 py-0.5 text-xs font-bold text-teal-700 tabular-nums">
              {verifiedConfirmed.length}
            </span>
          </div>
          <p className="text-xs text-slate-500">Explicitly stated by the client</p>
        </div>

        {verifiedConfirmed.length > 0 ? (
          <ul className="divide-y divide-slate-200/75">
            {verifiedConfirmed.map((item) => {
              const quoteOpen = openQuotes.has(item.id)
              return (
                <li key={item.id} className="py-4 first:pt-4 last:pb-1">
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h4 className="font-heading text-sm font-bold text-slate-900 sm:text-[15px]">
                          {item.title}
                        </h4>
                        <CategoryBadge category={item.category} />
                      </div>
                      {item.description && (
                        <p className="mt-1.5 text-sm leading-relaxed text-slate-600">{item.description}</p>
                      )}
                    </div>

                    {item.evidence && (
                      <button
                        type="button"
                        aria-expanded={quoteOpen}
                        onClick={() => toggleQuote(item.id)}
                        className="inline-flex shrink-0 items-center gap-1.5 self-start rounded-lg border border-slate-200/90 bg-slate-50/80 px-2.5 py-1.5 text-xs font-semibold text-slate-700 transition-colors hover:border-teal-300 hover:bg-teal-50/60 hover:text-teal-800"
                      >
                        <Quote className="size-3 text-teal-600" aria-hidden="true" />
                        {quoteOpen ? 'Hide quote' : 'Client quote'}
                        <ChevronDown
                          className={cn('size-3.5 transition-transform duration-150', quoteOpen && 'rotate-180')}
                          aria-hidden="true"
                        />
                      </button>
                    )}
                  </div>

                  <AnimatePresence initial={false}>
                    {quoteOpen && item.evidence && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2, ease: EASE }}
                        className="overflow-hidden"
                      >
                        <QuoteBlock
                          text={item.evidence.text}
                          compact
                          className="mt-3 border-teal-200/70 bg-teal-50/35"
                          onViewSource={
                            item.evidence.start !== null
                              ? () => onViewSource(item.evidence ?? undefined, item.id)
                              : undefined
                          }
                        />
                      </motion.div>
                    )}
                  </AnimatePresence>
                </li>
              )
            })}
          </ul>
        ) : (
          <p className="mt-4 rounded-xl bg-slate-50/80 px-4 py-3 text-sm text-slate-500">
            No requirements could be tied directly to a verified quote from the client message.
          </p>
        )}

        {flaggedCount > 0 && (
          <div className="mt-4 flex items-start gap-2 rounded-xl bg-amber-50/75 px-3.5 py-2.5 text-xs text-amber-800">
            <ShieldAlert className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
            <span>
              {flaggedCount} suggested item{flaggedCount === 1 ? '' : 's'} had unverified wording and{' '}
              {flaggedCount === 1 ? 'is' : 'are'} excluded from confirmed requirements.
            </span>
          </div>
        )}

        <div className="mt-5 flex items-center gap-2 border-t border-slate-200/75 pt-4 text-xs text-slate-500">
          <ShieldCheck className="size-4 shrink-0 text-teal-600" aria-hidden="true" />
          <span>Confirmed items are backed by exact quotes from the client message.</span>
        </div>
      </section>

      {/* 3. Unclear Requirements (Amber identity, collapsed by default, compact empty state) */}
      <section
        id="req-unclear"
        aria-labelledby="req-unclear-heading"
        className="scroll-mt-52 rounded-2xl border border-slate-200/80 bg-white p-7 md:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200/75">
          <div className="flex items-center gap-2.5">
            <AlertTriangle className="size-4.5 text-amber-600" aria-hidden="true" />
            <h3 id="req-unclear-heading" className="font-heading text-lg font-bold text-slate-900">
              Unclear
            </h3>
            <span className="rounded-full border border-amber-200/80 bg-amber-50 px-2 py-0.5 text-xs font-bold text-amber-800 tabular-nums">
              {analysis.unclearRequirements.length}
            </span>
          </div>
          {analysis.unclearRequirements.length > 0 ? (
            <button
              type="button"
              onClick={() =>
                setOpenUnclearIds(
                  allUnclearOpen ? new Set() : new Set(analysis.unclearRequirements.map((item) => item.id)),
                )
              }
              className="text-xs font-semibold text-indigo-600 transition-colors hover:text-indigo-800"
            >
              {allUnclearOpen ? 'Collapse all' : 'Expand all'}
            </button>
          ) : (
            <p className="text-xs text-slate-500">Mentioned, but not sufficiently explained</p>
          )}
        </div>
        {analysis.unclearRequirements.length > 0 && (
          <p className="mt-3 text-xs text-slate-500">
            Mentioned by the client, but not sufficiently explained. Click any row to expand details and the suggested question.
          </p>
        )}

        {analysis.unclearRequirements.length > 0 ? (
          <div className="mt-4 divide-y divide-slate-200/75 overflow-hidden rounded-xl border border-slate-200/80 bg-white">
            {analysis.unclearRequirements.map((item) => {
              const isOpen = openUnclearIds.has(item.id)
              const linked = questionsByGap.get(item.id) ?? []
              return (
                <div key={item.id}>
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => toggleUnclear(item.id)}
                    className={cn(
                      'flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors outline-none hover:bg-slate-50/80 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-400/50',
                      isOpen && 'bg-slate-50/75',
                    )}
                  >
                    <span className="flex min-w-0 flex-wrap items-center gap-2.5">
                      <span className="size-1.5 shrink-0 rounded-full bg-amber-500" aria-hidden="true" />
                      <span className="text-sm font-semibold text-slate-900">{item.title}</span>
                      <PriorityBadge priority={item.priority} />
                    </span>
                    <ChevronDown
                      className={cn(
                        'size-4 shrink-0 text-slate-400 transition-transform duration-150',
                        isOpen && 'rotate-180 text-slate-700',
                      )}
                      aria-hidden="true"
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{ opacity: 0, height: 0 }}
                        animate={{ opacity: 1, height: 'auto' }}
                        exit={{ opacity: 0, height: 0 }}
                        transition={{ duration: 0.2, ease: EASE }}
                        className="overflow-hidden"
                      >
                        <div className="space-y-3 border-t border-slate-200/70 bg-slate-50/60 px-4 py-4 text-sm">
                          {item.description && (
                            <p className="leading-relaxed text-slate-600">
                              <span className="font-semibold text-slate-900">Why clarification is needed: </span>
                              {item.description}
                            </p>
                          )}
                          {(item.suggestedClarification || linked[0]?.question) && (
                            <div className="flex items-start justify-between gap-3 rounded-lg border border-slate-200/80 bg-white px-3.5 py-2.5 text-xs leading-relaxed text-slate-700 sm:text-[13px]">
                              <span className="flex items-start gap-2">
                                <Lightbulb className="mt-0.5 size-3.5 shrink-0 text-amber-600" aria-hidden="true" />
                                <span>
                                  <span className="font-semibold text-slate-900">Suggested question: </span>
                                  {linked[0]?.question || item.suggestedClarification}
                                </span>
                              </span>
                              <CopyButton
                                text={linked[0]?.question || item.suggestedClarification}
                                label="Copy"
                                copiedLabel="Copied"
                                toastOnCopy={false}
                                className="shrink-0"
                              />
                            </div>
                          )}
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              )
            })}
          </div>
        ) : (
          <p className="mt-4 rounded-xl bg-slate-50/80 px-4 py-3 text-sm text-slate-500">
            No unclear requirements — everything the client mentioned was specific.
          </p>
        )}
      </section>

      {/* 4. Missing Requirements (Red identity, priority groups, collapsed by default) */}
      <section
        id="req-missing"
        aria-labelledby="req-missing-heading"
        className="scroll-mt-52 rounded-2xl border border-slate-200/80 bg-white p-7 md:p-8"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 pb-4 border-b border-slate-200/75">
          <div className="flex items-center gap-2.5">
            <HelpCircle className="size-4.5 text-red-600" aria-hidden="true" />
            <h3 id="req-missing-heading" className="font-heading text-lg font-bold text-slate-900">
              Missing
            </h3>
            <span className="rounded-full border border-red-200/80 bg-red-50 px-2 py-0.5 text-xs font-bold text-red-700 tabular-nums">
              {analysis.missingDecisions.length}
            </span>
          </div>
          {analysis.missingDecisions.length > 0 && (
            <button
              type="button"
              onClick={() =>
                setOpenMissingIds(
                  allMissingOpen ? new Set() : new Set(analysis.missingDecisions.map((item) => item.id)),
                )
              }
              className="text-xs font-semibold text-indigo-600 transition-colors hover:text-indigo-800"
            >
              {allMissingOpen ? 'Collapse all' : 'Expand all'}
            </button>
          )}
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Information the client has not provided yet. Click any row to expand context and the suggested question.
        </p>

        {analysis.missingDecisions.length === 0 ? (
          <p className="mt-4 rounded-xl bg-slate-50/80 px-4 py-3 text-sm text-slate-500">
            No missing decisions were identified in this message.
          </p>
        ) : (
          <div className="mt-5 space-y-6">
            {PRIORITY_ORDER.map((priority) => {
              const group = analysis.missingDecisions.filter((item) => item.priority === priority)
              if (!group.length) return null
              return (
                <div key={priority}>
                  <div className="mb-2.5 flex items-center gap-2">
                    <PriorityBadge priority={priority} />
                    <span className="text-xs font-semibold text-slate-500 tabular-nums">{group.length}</span>
                  </div>
                  <div className="divide-y divide-slate-200/75 overflow-hidden rounded-xl border border-slate-200/80 bg-white">
                    {group.map((item) => {
                      const isOpen = openMissingIds.has(item.id)
                      const linked = questionsByGap.get(item.id) ?? []
                      return (
                        <div key={item.id}>
                          <button
                            type="button"
                            aria-expanded={isOpen}
                            onClick={() => toggleMissing(item.id)}
                            className={cn(
                              'flex min-h-[48px] w-full items-center justify-between gap-3 px-4 py-3.5 text-left transition-colors outline-none hover:bg-slate-50/80 focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-indigo-400/50',
                              isOpen && 'bg-slate-50/75',
                            )}
                          >
                            <span className="flex min-w-0 items-center gap-2.5 text-sm font-semibold text-slate-900">
                              <span className="size-1.5 shrink-0 rounded-full bg-red-500" aria-hidden="true" />
                              {item.title}
                            </span>
                            <ChevronDown
                              className={cn(
                                'size-4 shrink-0 text-slate-400 transition-transform duration-150',
                                isOpen && 'rotate-180 text-slate-700',
                              )}
                              aria-hidden="true"
                            />
                          </button>

                          <AnimatePresence initial={false}>
                            {isOpen && (
                              <motion.div
                                initial={{ opacity: 0, height: 0 }}
                                animate={{ opacity: 1, height: 'auto' }}
                                exit={{ opacity: 0, height: 0 }}
                                transition={{ duration: 0.2, ease: EASE }}
                                className="overflow-hidden"
                              >
                                <div className="space-y-3 border-t border-slate-200/70 bg-slate-50/60 px-4 py-4 text-sm">
                                  {item.description && (
                                    <p className="leading-relaxed text-slate-700">
                                      <span className="font-semibold text-slate-900">Missing information: </span>
                                      {item.description}
                                    </p>
                                  )}
                                  {item.whyItMatters && (
                                    <p className="leading-relaxed text-slate-600">
                                      <span className="font-semibold text-slate-900">Why it matters: </span>
                                      {item.whyItMatters}
                                    </p>
                                  )}
                                  {linked[0] && (
                                    <div className="flex items-start justify-between gap-3 rounded-lg border border-slate-200/80 bg-white px-3.5 py-2.5">
                                      <div className="min-w-0">
                                        <p className="text-[11px] font-semibold tracking-wide text-indigo-600 uppercase">
                                          Suggested client question
                                        </p>
                                        <p className="mt-1 text-xs leading-relaxed font-medium text-slate-900 sm:text-[13px]">
                                          {linked[0].question}
                                        </p>
                                      </div>
                                      <CopyButton
                                        text={linked[0].question}
                                        label="Copy"
                                        copiedLabel="Copied"
                                        toastOnCopy={false}
                                        className="shrink-0"
                                      />
                                    </div>
                                  )}
                                </div>
                              </motion.div>
                            )}
                          </AnimatePresence>
                        </div>
                      )
                    })}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </section>
    </div>
  )
}
