'use client'

import { MotionConfig, motion } from 'framer-motion'
import { BadgeCheck, ClipboardCheck, Quote, ShieldCheck } from 'lucide-react'
import { useInView } from '@/lib/client/use-in-view'

const EASE = [0.22, 1, 0.36, 1] as const

const TRUST_FEATURES = [
  {
    icon: ShieldCheck,
    title: 'No invented requirements.',
    body: 'Nothing becomes a requirement without client evidence.',
  },
  {
    icon: Quote,
    title: 'Every confirmed quote is verified against the original message.',
    body: 'Unmatched quotations are discarded and flagged.',
  },
  {
    icon: BadgeCheck,
    title: 'Proposed deliverables stay separate from confirmed scope.',
    body: 'Suggestions remain labelled Proposed until approved.',
  },
  {
    icon: ClipboardCheck,
    title: 'Missing information remains marked for client confirmation.',
    body: 'Unstated details say “To be confirmed with the client”.',
  },
]

export function TrustSection() {
  const { ref, inView } = useInView<HTMLDivElement>(0.12)

  return (
    <MotionConfig reducedMotion="user">
      <section aria-labelledby="trust-heading" className="overflow-x-clip border-b border-border/70 bg-white">
        <div className="mx-auto w-full max-w-6xl px-5 py-14 md:px-8 md:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow text-primary">Built on trust</p>
            <h2
              id="trust-heading"
              className="mt-2.5 font-heading text-2xl font-bold tracking-tight text-navy text-balance md:text-3xl"
            >
              Clarity without assumptions.
            </h2>
          </div>

          <div ref={ref} className="mt-10 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {TRUST_FEATURES.map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 12 }}
                animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 12 }}
                transition={{ duration: 0.4, delay: index * 0.08, ease: EASE }}
                className="group rounded-2xl border border-border bg-surface/60 p-5 transition-all duration-200 hover:border-sky/50 hover:bg-pale/45"
              >
                <span className="flex size-10 items-center justify-center rounded-xl border border-sky/25 bg-white text-primary shadow-[0_4px_12px_-6px_rgba(8,117,232,0.3)] transition-colors group-hover:bg-primary group-hover:text-white">
                  <feature.icon className="size-4.5" aria-hidden="true" />
                </span>
                <h3 className="mt-4 font-heading text-sm leading-snug font-bold text-navy">
                  {feature.title}
                </h3>
                <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">{feature.body}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    </MotionConfig>
  )
}
