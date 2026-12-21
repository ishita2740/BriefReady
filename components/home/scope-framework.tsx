'use client'

import type { CSSProperties } from 'react'
import { ClipboardCheck, FileOutput, FolderKanban, ListFilter, ScanSearch, type LucideIcon } from 'lucide-react'
import { SCOPE_FRAMEWORK } from '@/lib/content/scope'
import { useInView } from '@/lib/client/use-in-view'

const STEP_ICONS: Record<string, LucideIcon> = {
  scan: ScanSearch,
  capture: ClipboardCheck,
  organize: FolderKanban,
  prioritize: ListFilter,
  explain: FileOutput,
}

const STEP_CARD_HOVER =
  'group-hover:-translate-y-1 group-hover:border-primary/40 group-hover:shadow-[0_24px_45px_-30px_rgba(8,117,232,0.65)] group-focus-within:-translate-y-1 group-focus-within:border-primary/40 group-focus-within:shadow-[0_24px_45px_-30px_rgba(8,117,232,0.65)]'

const STEP_ICON_HOVER =
  'group-hover:bg-primary group-hover:text-primary-foreground group-focus-within:bg-primary group-focus-within:text-primary-foreground'

export function ScopeFramework() {
  const { ref, inView } = useInView<HTMLDivElement>()

  return (
    <section id="method" className="scroll-mt-20 border-y border-border/70 bg-surface">
      <div className="mx-auto w-full max-w-6xl px-5 py-11 md:px-8 md:py-14">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow text-primary">How BriefReady reads a request</p>
          <h2 className="mt-2.5 font-heading text-2xl font-bold tracking-tight text-navy text-balance md:text-3xl">
            The S.C.O.P.E. Method
          </h2>
          <p className="mt-2 text-base leading-relaxed text-muted-foreground">Five steps. One clearer brief.</p>
        </div>

        <div ref={ref} data-scope={inView ? 'in' : 'out'} className="relative mt-9 md:mt-10">
          <div
            aria-hidden="true"
            className="pointer-events-none absolute top-7 right-[10%] left-[10%] hidden h-[3px] -translate-y-1/2 overflow-hidden rounded-full bg-border lg:block"
          >
            <span className="scope-line-fill absolute inset-0 rounded-full" />
            <span className="scope-line-pulse absolute inset-y-0 left-0 w-1/4 rounded-full" />
          </div>

          <ol className="hidden lg:grid lg:grid-cols-5">
            {SCOPE_FRAMEWORK.map((step, index) => {
              const Icon = STEP_ICONS[step.id] ?? ScanSearch
              return (
                <li
                  key={step.id}
                  style={{ '--i': index } as CSSProperties}
                  className="scope-step group flex flex-col items-center px-2"
                >
                  <span className="scope-node relative z-10 flex size-14 shrink-0 items-center justify-center rounded-full border-2 border-border bg-card font-heading text-2xl leading-none font-extrabold text-primary shadow-[0_10px_24px_-16px_rgba(9,47,104,0.45)] transition-all duration-300 group-hover:border-primary group-hover:bg-primary group-hover:text-primary-foreground group-focus-within:border-primary group-focus-within:bg-primary group-focus-within:text-primary-foreground">
                    {step.letter}
                  </span>
                  <div
                    tabIndex={0}
                    className={`relative mt-3.5 flex w-full flex-1 flex-col items-center rounded-2xl border border-border bg-card px-4 pt-4 pb-4 text-center outline-none transition-all duration-300 focus-visible:ring-3 focus-visible:ring-ring/50 ${STEP_CARD_HOVER}`}
                  >
                    <span
                      className={`flex size-9 items-center justify-center rounded-xl bg-secondary text-primary transition-colors duration-300 ${STEP_ICON_HOVER}`}
                    >
                      <Icon className="size-4" aria-hidden="true" />
                    </span>
                    <h3 className="mt-2.5 font-heading text-[13px] font-bold tracking-[0.08em] text-navy uppercase">
                      {step.title}
                    </h3>
                    <p className="pointer-events-none absolute top-full left-1/2 z-20 mt-2 w-[min(15rem,120%)] translate-y-1 -translate-x-1/2 rounded-xl border border-primary/20 bg-card px-3 py-2 text-xs leading-relaxed text-muted-foreground opacity-0 shadow-[0_18px_35px_-22px_rgba(9,47,104,0.55)] transition-all duration-300 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100">
                      {step.description}
                    </p>
                  </div>
                </li>
              )
            })}
          </ol>

          <ol className="relative flex flex-col gap-3 lg:hidden">
            <li
              aria-hidden="true"
              className="pointer-events-none absolute top-6 bottom-6 left-6 w-[3px] -translate-x-1/2 rounded-full bg-border"
            >
              <span className="scope-line-fill-v absolute inset-0 rounded-full" />
            </li>
            {SCOPE_FRAMEWORK.map((step, index) => {
              const Icon = STEP_ICONS[step.id] ?? ScanSearch
              return (
                <li
                  key={step.id}
                  style={{ '--i': index } as CSSProperties}
                  className="scope-step flex items-start gap-3"
                >
                  <span className="scope-node relative z-10 flex size-12 shrink-0 items-center justify-center rounded-full border-2 border-border bg-card font-heading text-xl leading-none font-extrabold text-primary shadow-[0_10px_24px_-16px_rgba(9,47,104,0.45)]">
                    {step.letter}
                  </span>
                  <div className="min-w-0 flex-1 rounded-2xl border border-border bg-card px-4 py-3">
                    <div className="flex items-center gap-2">
                      <span className="flex size-7 shrink-0 items-center justify-center rounded-lg bg-secondary text-primary">
                        <Icon className="size-3.5" aria-hidden="true" />
                      </span>
                      <h3 className="font-heading text-sm font-bold tracking-[0.06em] text-navy uppercase">
                        {step.title}
                      </h3>
                    </div>
                    <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{step.description}</p>
                  </div>
                </li>
              )
            })}
          </ol>
        </div>
      </div>
    </section>
  )
}
