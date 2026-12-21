'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowRight,
  CircleCheck,
  Lightbulb,
  ListChecks,
  MessageCircleQuestion,
  ShieldAlert,
  ShieldCheck,
} from 'lucide-react'
import { CategoryBadge, CountChip, PriorityBadge, StatusPill } from '@/components/brief-badges'
import { QuoteBlock } from '@/components/brief/quote-block'
import { CopyButton } from '@/components/copy-button'
import { Button } from '@/components/ui/button'
import { HighlightedRequest, type HighlightRange } from '@/components/workspace/original-request'
import { collectGaps, gapTitleMap } from '@/lib/brief/gaps'
import { buildAnalysisText } from '@/lib/export/report'
import type { BriefRecord, EvidenceQuote } from '@/lib/types'
import { cn } from '@/lib/utils'

type AnalysisTabProps = {
  brief: BriefRecord
  title: string
  onOpenChecklist: () => void
}

function SectionHeading({ id, title, count, hint }: { id: string; title: string; count?: number; hint?: string }) {
  return (
    <div className="max-w-3xl">
      <h2 id={id} className="font-heading text-lg font-bold tracking-tight text-navy md:text-xl">
        {title}
        {typeof count === 'number' && (
          <span className="ml-2 align-middle font-sans text-sm font-semibold text-muted-foreground tabular-nums">
            {count}
          </span>
        )}
      </h2>
      {hint && <p className="mt-1 text-sm leading-relaxed text-muted-foreground">{hint}</p>}
    </div>
  )
}

export function AnalysisTab({ brief, title, onOpenChecklist }: AnalysisTabProps) {
  const { analysis } = brief
  const [highlight, setHighlight] = useState<HighlightRange | null>(null)
  const markRef = useRef<HTMLElement | null>(null)

  useEffect(() => {
    if (!highlight) return
    const timer = window.setTimeout(() => {
      markRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' })
    }, 50)
    return () => window.clearTimeout(timer)
  }, [highlight])

  const viewSource = (quote: EvidenceQuote | undefined, id: string) => {
    if (!quote || quote.start === null || quote.end === null) return
    setHighlight({ start: quote.start, end: quote.end, id })
  }

  const verifiedConfirmed = useMemo(
    () => analysis.confirmedRequirements.filter((item) => item.evidence?.verified),
    [analysis.confirmedRequirements],
  )
  const unverifiedConfirmed = useMemo(
    () => analysis.confirmedRequirements.filter((item) => !item.evidence?.verified),
    [analysis.confirmedRequirements],
  )
  const suggested = analysis.suggestedRequirements ?? []
  const flaggedFindings = analysis.flaggedFindings ?? []
  const flaggedUnclear = useMemo(
    () => analysis.unclearRequirements.filter((item) => item.evidenceIssue),
    [analysis.unclearRequirements],
  )
  const needsReviewCount =
    suggested.length + unverifiedConfirmed.length + flaggedUnclear.length + flaggedFindings.length
  const gaps = useMemo(() => collectGaps(analysis), [analysis])
  const gapTitles = useMemo(() => gapTitleMap(gaps), [gaps])
  const questionsByGap = useMemo(() => {
    const map = new Map<string, string[]>()
    for (const question of analysis.clarificationQuestions) {
      for (const gapId of question.relatedGapIds) {
        const list = map.get(gapId) ?? []
        list.push(question.question)
        map.set(gapId, list)
      }
    }
    return map
  }, [analysis.clarificationQuestions])

  const verifiedQuoteCount =
    verifiedConfirmed.length +
    analysis.unclearRequirements.filter((item) => item.evidence?.verified).length +
    analysis.conflicts.reduce((count, conflict) => count + conflict.quotes.length, 0)

  return (
    <div>
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div className="max-w-2xl">
          <h2 className="font-heading text-xl font-bold tracking-tight text-navy md:text-2xl">
            Your project, understood.
          </h2>
          <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground md:text-[15px]">
            Here is what your client actually asked for, what is still unclear, and the decisions nobody has made yet.
          </p>
        </div>
        <CopyButton
          variant="outline"
          text={buildAnalysisText(analysis, title)}
          label="Copy analysis"
          copiedLabel="Requirement analysis copied"
        />
      </div>

      <div className="mt-5 flex flex-wrap items-center gap-2">
        <CountChip label="confirmed" value={verifiedConfirmed.length} tone="confirmed" />
        <CountChip label="unclear" value={analysis.unclearRequirements.length} tone="unclear" />
        <CountChip label="missing decisions" value={analysis.missingDecisions.length} tone="missing" />
        {analysis.conflicts.length > 0 && (
          <CountChip label="conflicts" value={analysis.conflicts.length} tone="conflict" />
        )}
        <CountChip label="questions to ask" value={analysis.clarificationQuestions.length} tone="primary" />
        {needsReviewCount > 0 && <CountChip label="flagged" value={needsReviewCount} tone="unclear" />}
      </div>

      <section aria-labelledby="original-request-heading" className="mt-8">
        <div className="rounded-2xl border border-border bg-surface p-4 md:p-6">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 id="original-request-heading" className="eyebrow text-primary">
              Original client request
            </h2>
            <CopyButton text={brief.originalRequest} label="Copy original request" copiedLabel="Original request copied" />
          </div>
          <p className="mt-3 text-[15px] leading-relaxed whitespace-pre-wrap text-foreground">
            <HighlightedRequest text={brief.originalRequest} highlight={highlight} markRef={markRef} />
          </p>
          <p className="mt-4 border-t border-border/70 pt-3 text-xs leading-relaxed text-muted-foreground">
            Shown exactly as you pasted it. Every quote in this analysis is checked against this text — use
            &ldquo;View in message&rdquo; to see where it came from.
          </p>
        </div>
      </section>

      {(analysis.projectOverview || analysis.projectGoals.length > 0) && (
        <section aria-labelledby="goals-heading" className="mt-10">
          <SectionHeading
            id="goals-heading"
            title="What your client wants"
            hint="Written from the client's own framing — nothing added."
          />
          {analysis.projectOverview && (
            <p className="mt-4 max-w-3xl text-[15px] leading-relaxed text-foreground/90">{analysis.projectOverview}</p>
          )}
          {analysis.projectGoals.length > 0 && (
            <ul className="mt-4 grid gap-2.5 sm:grid-cols-2">
              {analysis.projectGoals.map((goal) => (
                <li key={goal} className="flex items-start gap-2.5 rounded-xl border border-border bg-card px-3.5 py-3">
                  <CircleCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                  <span className="text-sm leading-relaxed text-foreground">{goal}</span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      <section aria-labelledby="confirmed-heading" className="mt-10">
        <SectionHeading
          id="confirmed-heading"
          title="Confirmed requirements"
          count={verifiedConfirmed.length}
          hint="Stated in the client's message and backed by a quote that was found in it."
        />
        {verifiedConfirmed.length > 0 ? (
          <div className="mt-4 grid gap-3">
            {verifiedConfirmed.map((item) => (
              <article key={item.id} className="rounded-2xl border border-border bg-card p-4 md:p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill tone="confirmed">Confirmed</StatusPill>
                  <CategoryBadge category={item.category} />
                  <PriorityBadge priority={item.priority} />
                </div>
                <h3 className="mt-2.5 font-heading text-base font-bold text-navy">{item.title}</h3>
                {item.description && (
                  <p className="mt-1.5 text-sm leading-relaxed text-foreground/85">{item.description}</p>
                )}
                {item.evidence && (
                  <QuoteBlock
                    text={item.evidence.text}
                    className="mt-3"
                    onViewSource={
                      item.evidence.start !== null ? () => viewSource(item.evidence ?? undefined, item.id) : undefined
                    }
                  />
                )}
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-4 rounded-2xl border border-dashed border-border bg-card px-4 py-5 text-sm text-muted-foreground">
            No requirement in this message could be tied to the client&apos;s exact words, so nothing is shown as
            confirmed yet.
          </p>
        )}

        {(suggested.length > 0 || unverifiedConfirmed.length > 0) && (
          <div className="mt-4 rounded-2xl border border-status-unclear-border bg-status-unclear-bg p-4 md:p-5">
            <div className="flex items-start gap-2.5">
              <ShieldAlert className="mt-0.5 size-4 shrink-0 text-status-unclear" aria-hidden="true" />
              <div>
                <p className="text-sm font-semibold text-status-unclear">
                  {suggested.length + unverifiedConfirmed.length} suggested requirement
                  {suggested.length + unverifiedConfirmed.length === 1 ? '' : 's'} could not be verified
                </p>
                <p className="mt-1 text-xs leading-relaxed text-status-unclear">
                  These were proposed by the analysis, but the supporting words were not found word-for-word in the
                  original request. They are flagged for review and are not treated as confirmed scope.
                </p>
              </div>
            </div>
            <ul className="mt-3 space-y-2">
              {suggested.map((item) => (
                <li key={item.id} className="rounded-xl border border-status-unclear-border/70 bg-background px-3.5 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill tone="unclear">Needs verification</StatusPill>
                    <CategoryBadge category={item.category} />
                    <PriorityBadge priority={item.priority} />
                  </div>
                  <p className="mt-2 text-sm font-medium text-navy">{item.title}</p>
                  {item.description && (
                    <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{item.description}</p>
                  )}
                  <p className="mt-2 text-xs leading-relaxed text-status-unclear">{item.issue.message}</p>
                  {item.issue.proposedQuote ? (
                    <QuoteBlock text={item.issue.proposedQuote} verified={false} compact className="mt-2" />
                  ) : item.proposedQuote ? (
                    <QuoteBlock text={item.proposedQuote} verified={false} compact className="mt-2" />
                  ) : null}
                </li>
              ))}
              {unverifiedConfirmed.map((item) => (
                <li key={item.id} className="rounded-xl border border-status-unclear-border/70 bg-background px-3.5 py-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill tone="unclear">Not verified</StatusPill>
                    <CategoryBadge category={item.category} />
                    <PriorityBadge priority={item.priority} />
                  </div>
                  <p className="mt-2 text-sm font-medium text-navy">{item.title}</p>
                  {item.description && (
                    <p className="mt-0.5 text-sm leading-relaxed text-muted-foreground">{item.description}</p>
                  )}
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      <section aria-labelledby="unclear-heading" className="mt-10">
        <SectionHeading
          id="unclear-heading"
          title="Unclear requirements"
          count={analysis.unclearRequirements.length}
          hint="Mentioned by the client, but too vague to build from."
        />
        {analysis.unclearRequirements.length > 0 ? (
          <div className="mt-4 grid gap-3">
            {analysis.unclearRequirements.map((item) => (
              <article key={item.id} className="rounded-2xl border border-border bg-card p-4 md:p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill tone="unclear">Unclear</StatusPill>
                  <PriorityBadge priority={item.priority} />
                </div>
                <h3 className="mt-2.5 font-heading text-base font-bold text-navy">{item.title}</h3>
                {item.description && (
                  <p className="mt-1.5 text-sm leading-relaxed text-foreground/85">{item.description}</p>
                )}
                {item.evidence && (
                  <QuoteBlock
                    text={item.evidence.text}
                    verified={item.evidence.verified}
                    className="mt-3"
                    onViewSource={
                      item.evidence.start !== null ? () => viewSource(item.evidence ?? undefined, item.id) : undefined
                    }
                  />
                )}
                {item.evidenceIssue && (
                  <div className="mt-3 rounded-xl border border-status-missing-border bg-status-missing-bg px-3.5 py-3">
                    <p className="flex items-center gap-2 text-sm font-semibold text-status-missing">
                      <ShieldAlert className="size-4 shrink-0" aria-hidden="true" />
                      Quotation not verified
                    </p>
                    <p className="mt-1 text-xs leading-relaxed text-status-missing">{item.evidenceIssue.message}</p>
                    {item.evidenceIssue.proposedQuote && (
                      <QuoteBlock text={item.evidenceIssue.proposedQuote} verified={false} compact className="mt-2" />
                    )}
                  </div>
                )}
                {item.suggestedClarification && (
                  <div className="mt-3 flex items-start gap-2.5 rounded-xl bg-secondary px-3.5 py-3 text-sm text-navy">
                    <Lightbulb className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                    <p className="leading-relaxed">
                      <span className="font-semibold">What to clarify: </span>
                      {item.suggestedClarification}
                    </p>
                  </div>
                )}
              </article>
            ))}
          </div>
        ) : (
          <p className="mt-4 rounded-2xl border border-dashed border-border bg-card px-4 py-5 text-sm text-muted-foreground">
            Nothing in the message was too vague to act on.
          </p>
        )}
      </section>

      <section aria-labelledby="missing-heading" className="mt-10">
        <SectionHeading
          id="missing-heading"
          title="Missing decisions"
          count={analysis.missingDecisions.length}
          hint="Things a professional needs to know before building that the client never mentioned."
        />
        {analysis.missingDecisions.length > 0 ? (
          <div className="mt-4 grid gap-3 md:grid-cols-2">
            {analysis.missingDecisions.map((item) => {
              const linked = questionsByGap.get(item.id) ?? []
              return (
                <article key={item.id} className="flex h-full flex-col rounded-2xl border border-border bg-card p-4 md:p-5">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusPill tone="missing">Missing decision</StatusPill>
                    <PriorityBadge priority={item.priority} />
                  </div>
                  <h3 className="mt-2.5 font-heading text-base font-bold text-navy">{item.title}</h3>
                  {item.description && (
                    <p className="mt-1.5 text-sm leading-relaxed text-foreground/85">{item.description}</p>
                  )}
                  {item.whyItMatters && (
                    <p className="mt-2.5 text-sm leading-relaxed text-muted-foreground">
                      <span className="font-semibold text-navy">Why it matters: </span>
                      {item.whyItMatters}
                    </p>
                  )}
                  {linked.length > 0 && (
                    <div className="mt-3 rounded-xl border border-border/80 bg-surface px-3.5 py-2.5">
                      <p className="text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                        Suggested question
                      </p>
                      <p className="mt-1 text-sm leading-relaxed text-navy">{linked[0]}</p>
                    </div>
                  )}
                </article>
              )
            })}
          </div>
        ) : (
          <p className="mt-4 rounded-2xl border border-dashed border-border bg-card px-4 py-5 text-sm text-muted-foreground">
            No missing decisions were identified in this message.
          </p>
        )}
      </section>

      {analysis.conflicts.length > 0 && (
        <section aria-labelledby="conflicts-heading" className="mt-10">
          <SectionHeading
            id="conflicts-heading"
            title="Conflicts in the request"
            count={analysis.conflicts.length}
            hint="Two things the client said that cannot both be true. Both sides are quoted."
          />
          <div className="mt-4 grid gap-3">
            {analysis.conflicts.map((item) => (
              <article key={item.id} className="rounded-2xl border border-status-conflict-border bg-card p-4 md:p-5">
                <StatusPill tone="conflict">Conflict</StatusPill>
                <h3 className="mt-2.5 font-heading text-base font-bold text-navy">{item.title}</h3>
                {item.description && (
                  <p className="mt-1.5 text-sm leading-relaxed text-foreground/85">{item.description}</p>
                )}
                <div className="mt-3 grid gap-3 md:grid-cols-2">
                  {item.quotes.map((quote, index) => (
                    <div key={`${item.id}-${index}`}>
                      <p className="mb-1.5 text-[11px] font-semibold tracking-wide text-muted-foreground uppercase">
                        Quote {index + 1}
                      </p>
                      <QuoteBlock
                        text={quote.text}
                        verified={quote.verified}
                        onViewSource={
                          quote.start !== null
                            ? () => viewSource(quote, `${item.id}-${index}`)
                            : undefined
                        }
                      />
                    </div>
                  ))}
                </div>
                {item.resolutionQuestion && (
                  <div className="mt-3 flex items-start gap-2.5 rounded-xl bg-status-conflict-bg px-3.5 py-3 text-sm text-status-conflict">
                    <MessageCircleQuestion className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
                    <p className="leading-relaxed">
                      <span className="font-semibold">Ask your client: </span>
                      {item.resolutionQuestion}
                    </p>
                  </div>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      {flaggedFindings.length > 0 && (
        <section aria-labelledby="flagged-heading" className="mt-10">
          <SectionHeading
            id="flagged-heading"
            title="Flagged for review"
            count={flaggedFindings.length}
            hint="These findings could not be backed by verified quotations, so they are not presented as evidence."
          />
          <div className="mt-4 grid gap-3">
            {flaggedFindings.map((item) => (
              <article key={item.id} className="rounded-2xl border border-status-unclear-border bg-card p-4 md:p-5">
                <div className="flex flex-wrap items-center gap-2">
                  <StatusPill tone="unclear">Needs review</StatusPill>
                  <PriorityBadge priority={item.priority} />
                </div>
                <h3 className="mt-2.5 font-heading text-base font-bold text-navy">{item.title}</h3>
                {item.description && (
                  <p className="mt-1.5 text-sm leading-relaxed text-foreground/85">{item.description}</p>
                )}
                <p className="mt-2.5 text-xs leading-relaxed text-status-unclear">{item.issue.message}</p>
                {item.proposedQuotes.length > 0 && (
                  <ul className="mt-2 grid gap-2">
                    {item.proposedQuotes.map((quote, index) => (
                      <li key={`${item.id}-${index}`}>
                        <QuoteBlock text={quote} verified={false} compact />
                      </li>
                    ))}
                  </ul>
                )}
              </article>
            ))}
          </div>
        </section>
      )}

      <section aria-labelledby="deliverables-heading" className="mt-10">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <SectionHeading
            id="deliverables-heading"
            title="Deliverables"
            count={analysis.deliverables.length}
            hint="Concrete outputs this project needs. Proposed items still need your client's approval."
          />
          <Button variant="outline" onClick={onOpenChecklist} className="h-10 rounded-xl px-3.5 text-sm">
            <ListChecks className="size-4" aria-hidden="true" />
            Open checklist
            <ArrowRight className="size-4" aria-hidden="true" />
          </Button>
        </div>
        {analysis.deliverables.length > 0 ? (
          <ul className="mt-4 grid gap-3 md:grid-cols-2">
            {analysis.deliverables.map((item) => (
              <li key={item.id} className="rounded-2xl border border-border bg-card p-4 md:p-5">
                <StatusPill tone={item.status === 'confirmed' ? 'confirmed' : 'proposed'}>
                  {item.status === 'confirmed' ? 'Confirmed' : 'Proposed — needs approval'}
                </StatusPill>
                <h3 className="mt-2.5 font-heading text-base font-bold text-navy">{item.title}</h3>
                {item.description && (
                  <p className="mt-1.5 text-sm leading-relaxed text-foreground/85">{item.description}</p>
                )}
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-2xl border border-dashed border-border bg-card px-4 py-5 text-sm text-muted-foreground">
            No deliverables were identified yet. You can add your own in the checklist.
          </p>
        )}
      </section>

      {(analysis.risks.length > 0 || analysis.assumptionsToAvoid.length > 0) && (
        <section aria-labelledby="risks-heading" className="mt-10">
          <SectionHeading id="risks-heading" title="Risks and assumptions to avoid" />
          <div className="mt-4 grid gap-4 lg:grid-cols-[1.2fr_1fr]">
            {analysis.risks.length > 0 && (
              <ul className="grid gap-3">
                {analysis.risks.map((risk) => {
                  const related = risk.relatedGapIds
                    .map((gapId) => gapTitles.get(gapId))
                    .filter(Boolean) as string[]
                  return (
                    <li key={risk.id} className="rounded-2xl border border-border bg-card p-4 md:p-5">
                      <h3 className="font-heading text-base font-bold text-navy">{risk.title}</h3>
                      {risk.description && (
                        <p className="mt-1.5 text-sm leading-relaxed text-foreground/85">{risk.description}</p>
                      )}
                      {related.length > 0 && (
                        <div className="mt-3 flex flex-wrap gap-1.5">
                          {related.map((label) => (
                            <span
                              key={label}
                              className="rounded-md border border-border bg-surface px-1.5 py-0.5 text-[11px] text-muted-foreground"
                            >
                              {label}
                            </span>
                          ))}
                        </div>
                      )}
                    </li>
                  )
                })}
              </ul>
            )}
            {analysis.assumptionsToAvoid.length > 0 && (
              <div className="rounded-2xl border border-border bg-secondary/60 p-4 md:p-5">
                <h3 className="flex items-center gap-2 font-heading text-base font-bold text-navy">
                  <ShieldAlert className="size-4 text-primary" aria-hidden="true" />
                  Assumptions to avoid
                </h3>
                <ul className="mt-3 space-y-2.5">
                  {analysis.assumptionsToAvoid.map((item) => (
                    <li key={item} className="flex items-start gap-2.5 text-sm leading-relaxed text-foreground/90">
                      <span className="mt-2 size-1.5 shrink-0 rounded-full bg-primary" aria-hidden="true" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>
        </section>
      )}

      {analysis.nextSteps.length > 0 && (
        <section aria-labelledby="next-steps-heading" className="mt-10">
          <SectionHeading id="next-steps-heading" title="Next steps" hint="What to do before you start building." />
          <ol className="mt-4 grid gap-2.5">
            {analysis.nextSteps.map((step, index) => (
              <li key={step} className="flex items-start gap-3 rounded-2xl border border-border bg-card px-4 py-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-secondary text-xs font-bold text-navy tabular-nums">
                  {index + 1}
                </span>
                <span className="text-sm leading-relaxed text-foreground md:text-[15px]">{step}</span>
              </li>
            ))}
          </ol>
        </section>
      )}

      <div
        className={cn(
          'mt-10 flex flex-wrap items-center gap-x-3 gap-y-1.5 rounded-2xl border border-border bg-surface px-4 py-3.5 text-xs leading-relaxed text-muted-foreground',
        )}
      >
        <ShieldCheck className="size-4 shrink-0 text-primary" aria-hidden="true" />
        <span>
          {verifiedQuoteCount} quote{verifiedQuoteCount === 1 ? '' : 's'} verified against the original request.
          {needsReviewCount > 0
            ? ` ${needsReviewCount} finding${needsReviewCount === 1 ? '' : 's'} flagged because a quotation could not be verified.`
            : ''}
        </span>
      </div>
    </div>
  )
}
