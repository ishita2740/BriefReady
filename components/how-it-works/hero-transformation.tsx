'use client'

import { MotionConfig, motion } from 'framer-motion'
import { ArrowDown, ArrowRight, FileText, Sparkles } from 'lucide-react'
import { StatusPill } from '@/components/brief-badges'
import { useInView } from '@/lib/client/use-in-view'

const EASE = [0.22, 1, 0.36, 1] as const

const OUTPUT_ITEMS = [
  {
    tone: 'confirmed' as const,
    label: 'Confirmed',
    text: 'Browse products & pay by card',
    quote: '“browse products, pay by card”',
  },
  {
    tone: 'unclear' as const,
    label: 'Unclear',
    text: 'Visual style direction needs detail',
    quote: '“should look modern”',
  },
  {
    tone: 'missing' as const,
    label: 'Missing Decision',
    text: 'Budget & platform not stated',
    quote: 'Not addressed in message',
  },
  {
    tone: 'conflict' as const,
    label: 'Conflict',
    text: 'Timeline vs. undecided scope',
    quote: '“launch next month” vs. “not sure what my budget is yet”',
  },
]

export function HeroTransformation() {
  const { ref, inView } = useInView<HTMLDivElement>(0.1)

  return (
    <MotionConfig reducedMotion="user">
      <section className="hero-wash overflow-x-clip border-b border-border/70">
        <div className="mx-auto w-full max-w-6xl px-5 pt-11 pb-12 md:px-8 md:pt-14 md:pb-16">
          <div className="mx-auto max-w-2xl text-center">
            <motion.p
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, ease: EASE }}
              className="eyebrow text-primary"
            >
              Product tour
            </motion.p>
            <motion.h1
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.06, ease: EASE }}
              className="mt-3 font-heading text-3xl leading-[1.08] font-extrabold tracking-tight text-navy text-balance sm:text-4xl md:text-5xl"
            >
              From vague to ready.
            </motion.h1>
            <motion.p
              initial={{ opacity: 0, y: 12 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.48, delay: 0.12, ease: EASE }}
              className="mx-auto mt-3.5 max-w-xl text-base leading-relaxed text-muted-foreground text-pretty md:text-lg"
            >
              One client message. Five intelligent steps. A brief you can actually trust.
            </motion.p>
          </div>

          <div
            ref={ref}
            className="mt-9 grid items-center gap-4 lg:mt-11 lg:grid-cols-[minmax(0,1fr)_auto_minmax(0,1.08fr)] lg:gap-5"
          >
            {/* Unstructured client message */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
              transition={{ duration: 0.52, delay: 0.05, ease: EASE }}
              className="relative overflow-hidden rounded-2xl border border-border bg-white shadow-[0_18px_42px_-24px_rgba(9,47,104,0.18)]"
            >
              <div className="flex items-center justify-between border-b border-border/80 bg-surface/75 px-4 py-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-navy">
                  <span className="flex size-6 items-center justify-center rounded-md bg-white text-muted-foreground ring-1 ring-border">
                    <FileText className="size-3.5" aria-hidden="true" />
                  </span>
                  Client message
                </div>
                <span className="rounded-full border border-border bg-white px-2 py-0.5 text-[11px] font-medium text-muted-foreground">
                  Unstructured
                </span>
              </div>

              <div className="relative p-4 sm:p-5">
                <div
                  aria-hidden="true"
                  className="hiw-scan-line pointer-events-none absolute inset-x-4 top-3 h-0.5 rounded-full bg-gradient-to-r from-transparent via-primary/60 to-transparent"
                />
                <p className="text-[14px] leading-relaxed text-foreground/90 sm:text-[15px]">
                  “Hi! I run a handmade ceramics shop and need an online store. People should{' '}
                  <mark className="rounded bg-status-confirmed-bg px-1 py-0.5 text-status-confirmed">
                    browse products, pay by card
                  </mark>
                  , and I want to manage orders myself. It{' '}
                  <mark className="rounded bg-status-unclear-bg px-1 py-0.5 text-status-unclear">
                    should look modern
                  </mark>
                  . I&apos;d like to{' '}
                  <mark className="rounded bg-status-conflict-bg px-1 py-0.5 text-status-conflict">
                    launch next month
                  </mark>{' '}
                  but I&apos;m{' '}
                  <mark className="rounded bg-status-conflict-bg px-1 py-0.5 text-status-conflict">
                    not sure what my budget is yet
                  </mark>
                  .”
                </p>
                <div className="mt-4 flex flex-wrap items-center gap-1.5 text-[11px] text-muted-foreground">
                  <span className="rounded-md bg-surface px-2 py-0.5 ring-1 ring-border/80">Email paste</span>
                  <span className="rounded-md bg-surface px-2 py-0.5 ring-1 ring-border/80">No scope format</span>
                  <span className="rounded-md bg-surface px-2 py-0.5 ring-1 ring-border/80">Gaps hidden</span>
                </div>
              </div>
            </motion.div>

            {/* Center processing connector */}
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={inView ? { opacity: 1, scale: 1 } : { opacity: 0, scale: 0.9 }}
              transition={{ duration: 0.4, delay: 0.25, ease: EASE }}
              className="flex flex-col items-center justify-center gap-1.5 py-1 lg:px-1"
              aria-hidden="true"
            >
              <div className="hidden h-0.5 w-16 overflow-hidden rounded-full bg-border lg:block">
                <span className="hiw-flow-track block h-full w-1/2 rounded-full bg-gradient-to-r from-sky to-primary" />
              </div>
              <div className="flex size-11 items-center justify-center rounded-full border border-sky/40 bg-pale text-primary shadow-[0_10px_24px_-12px_rgba(8,117,232,0.55)]">
                <Sparkles className="size-4.5" />
              </div>
              <span className="hidden items-center gap-0.5 text-[11px] font-semibold tracking-wide text-primary uppercase lg:inline-flex">
                BriefReady
                <ArrowRight className="size-3" />
              </span>
              <span className="inline-flex items-center gap-1 text-[11px] font-semibold tracking-wide text-primary uppercase lg:hidden">
                Analysed
                <ArrowDown className="size-3" />
              </span>
            </motion.div>

            {/* Structured brief output */}
            <motion.div
              initial={{ opacity: 0, y: 18 }}
              animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
              transition={{ duration: 0.52, delay: 0.22, ease: EASE }}
              className="overflow-hidden rounded-2xl border border-sky/35 bg-white shadow-[0_22px_50px_-24px_rgba(9,47,104,0.22),0_4px_16px_-6px_rgba(8,117,232,0.1)]"
            >
              <div className="flex items-center justify-between border-b border-border/80 bg-pale/60 px-4 py-2.5">
                <div className="flex items-center gap-2 text-xs font-semibold text-navy">
                  <span className="flex size-6 items-center justify-center rounded-md bg-primary text-white">
                    <Sparkles className="size-3.5" aria-hidden="true" />
                  </span>
                  Structured brief
                </div>
                <span className="rounded-full border border-sky/35 bg-white px-2 py-0.5 text-[11px] font-semibold text-primary">
                  Evidence-checked
                </span>
              </div>

              <div className="divide-y divide-border/70 p-2 sm:p-2.5">
                {OUTPUT_ITEMS.map((item, idx) => (
                  <motion.div
                    key={item.label}
                    initial={{ opacity: 0, x: 10 }}
                    animate={inView ? { opacity: 1, x: 0 } : { opacity: 0, x: 10 }}
                    transition={{ duration: 0.36, delay: 0.34 + idx * 0.1, ease: EASE }}
                    className="flex flex-col gap-1.5 rounded-xl px-3 py-2.5 transition-colors hover:bg-surface/70 sm:flex-row sm:items-start sm:justify-between sm:gap-3"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-navy">{item.text}</p>
                      <p className="mt-0.5 text-xs text-muted-foreground">{item.quote}</p>
                    </div>
                    <StatusPill tone={item.tone} className="shrink-0 self-start sm:mt-0.5">
                      {item.label}
                    </StatusPill>
                  </motion.div>
                ))}
              </div>
            </motion.div>
          </div>
        </div>
      </section>
    </MotionConfig>
  )
}
