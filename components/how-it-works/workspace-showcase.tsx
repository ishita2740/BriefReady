'use client'

import { MotionConfig, motion } from 'framer-motion'
import {
  Check,
  Copy,
  Download,
  Mail,
  MessageCircleQuestion,
  PencilLine,
  RotateCcw,
} from 'lucide-react'
import { PriorityBadge, StatusPill } from '@/components/brief-badges'
import { useInView } from '@/lib/client/use-in-view'

const EASE = [0.22, 1, 0.36, 1] as const

function QuestionsMock() {
  const questions = [
    {
      priority: 'high' as const,
      question: 'What budget range should we plan around for the first launch?',
      gap: 'Missing Decision',
      tone: 'missing' as const,
    },
    {
      priority: 'medium' as const,
      question: 'Could you share 2–3 examples of “modern” sites you like?',
      gap: 'Unclear',
      tone: 'unclear' as const,
    },
    {
      priority: 'high' as const,
      question: 'Can the launch date flex if scope includes order management?',
      gap: 'Conflict',
      tone: 'conflict' as const,
    },
  ]

  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-2xl border border-sky/30 bg-white shadow-[0_20px_48px_-26px_rgba(9,47,104,0.22)]"
    >
      <div className="flex items-center justify-between border-b border-border/80 bg-pale/55 px-4 py-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-navy">
          <MessageCircleQuestion className="size-4 text-primary" />
          Clarification questions
        </div>
        <span className="inline-flex items-center gap-1.5 rounded-lg bg-primary px-2.5 py-1 text-[11px] font-semibold text-white">
          <Mail className="size-3" />
          Copy email
        </span>
      </div>
      <div className="divide-y divide-border/70 p-2.5">
        {questions.map((item) => (
          <div key={item.question} className="rounded-xl px-3 py-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-1.5">
                <PriorityBadge priority={item.priority} />
                <StatusPill tone={item.tone} className="text-[10px]">
                  {item.gap}
                </StatusPill>
              </div>
              <Copy className="size-3.5 text-muted-foreground/70" />
            </div>
            <p className="mt-2 text-xs leading-relaxed font-medium text-navy sm:text-[13px]">{item.question}</p>
          </div>
        ))}
      </div>
    </div>
  )
}

function ChecklistMock() {
  const items = [
    { label: 'Product catalogue & browsing', done: true, tone: 'confirmed' as const, status: 'Confirmed' },
    { label: 'Card checkout integration', done: true, tone: 'confirmed' as const, status: 'Confirmed' },
    { label: 'Self-serve order management', done: false, tone: 'confirmed' as const, status: 'Confirmed' },
    { label: 'Basic SEO & analytics setup', done: false, tone: 'proposed' as const, status: 'Proposed' },
  ]

  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-2xl border border-sky/30 bg-white shadow-[0_20px_48px_-26px_rgba(9,47,104,0.22)]"
    >
      <div className="border-b border-border/80 bg-pale/55 px-4 py-3">
        <div className="flex items-center justify-between text-xs font-semibold text-navy">
          <span>Deliverables checklist</span>
          <span className="tabular-nums text-primary">2 of 4 done</span>
        </div>
        <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-white">
          <div className="h-full w-1/2 rounded-full bg-primary" />
        </div>
      </div>
      <div className="space-y-2 p-3.5">
        {items.map((item) => (
          <div
            key={item.label}
            className="flex items-center justify-between gap-3 rounded-xl border border-border/80 bg-surface/65 px-3 py-2.5"
          >
            <div className="flex min-w-0 items-center gap-2.5">
              <span
                className={
                  item.done
                    ? 'flex size-4.5 shrink-0 items-center justify-center rounded-md bg-primary text-white'
                    : 'size-4.5 shrink-0 rounded-md border border-border bg-white'
                }
              >
                {item.done && <Check className="size-3 stroke-[3]" />}
              </span>
              <span
                className={
                  item.done
                    ? 'truncate text-xs text-muted-foreground line-through sm:text-[13px]'
                    : 'truncate text-xs font-medium text-navy sm:text-[13px]'
                }
              >
                {item.label}
              </span>
            </div>
            <StatusPill tone={item.tone} className="shrink-0 text-[10px]">
              {item.status}
            </StatusPill>
          </div>
        ))}
      </div>
    </div>
  )
}

function EditorMock() {
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-2xl border border-sky/30 bg-white shadow-[0_20px_48px_-26px_rgba(9,47,104,0.22)]"
    >
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/80 bg-pale/55 px-4 py-3">
        <div className="flex items-center gap-2 text-xs font-semibold text-navy">
          <PencilLine className="size-4 text-primary" />
          Brief editor
        </div>
        <div className="flex items-center gap-1.5">
          <span className="inline-flex items-center gap-1 rounded-full border border-status-confirmed-border bg-status-confirmed-bg px-2 py-0.5 text-[10px] font-semibold text-status-confirmed">
            <Check className="size-2.5 stroke-[3]" />
            Saved
          </span>
          <span className="inline-flex items-center gap-1 rounded-md border border-border bg-white px-2 py-0.5 text-[10px] font-medium text-muted-foreground">
            <RotateCcw className="size-2.5" />
            Original
          </span>
          <span className="inline-flex items-center gap-1 rounded-md bg-primary px-2 py-0.5 text-[10px] font-semibold text-white">
            <Download className="size-2.5" />
            Export
          </span>
        </div>
      </div>

      <div className="space-y-3 p-4">
        <div className="rounded-xl border border-border/80 bg-surface/65 p-3">
          <p className="text-[11px] font-semibold tracking-wider text-muted-foreground uppercase">
            01 · Project overview
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-foreground/90 sm:text-[13px]">
            Build an online store for a handmade ceramics business with product browsing, card checkout, and
            self-managed orders.
          </p>
        </div>
        <div className="rounded-xl border border-sky/50 bg-pale/25 p-3 ring-2 ring-pale">
          <p className="text-[11px] font-semibold tracking-wider text-primary uppercase">
            02 · Target launch &amp; budget
          </p>
          <p className="mt-1.5 text-xs leading-relaxed text-foreground/90 sm:text-[13px]">
            To be confirmed with the client after reviewing scope options.
            <span className="hiw-caret-blink ml-0.5 inline-block h-3.5 w-[2px] align-middle bg-primary" />
          </p>
        </div>
        <div className="flex items-center justify-between pt-0.5 text-[11px] text-muted-foreground">
          <span>16 editable sections</span>
          <span>PDF · Plain text</span>
        </div>
      </div>
    </div>
  )
}

export function WorkspaceShowcase() {
  const { ref, inView } = useInView<HTMLDivElement>(0.08)

  const features = [
    {
      eyebrow: 'Clarification',
      title: 'Questions your client can answer',
      description:
        'Every gap becomes a specific, prioritised question linked to what it resolves. Copy one at a time or send them together as a ready-to-use email.',
      mock: <QuestionsMock />,
      reverse: false,
    },
    {
      eyebrow: 'Delivery tracking',
      title: 'A checklist that moves with your project',
      description:
        'Check off deliverables as work progresses and keep notes per item. Proposed suggestions stay clearly labelled until your client approves them.',
      mock: <ChecklistMock />,
      reverse: true,
    },
    {
      eyebrow: 'Full control',
      title: 'Your brief, always editable',
      description:
        'Edit any section directly, track saves automatically, restore the original AI draft whenever you want, and export cleanly to PDF or text.',
      mock: <EditorMock />,
      reverse: false,
    },
  ]

  return (
    <MotionConfig reducedMotion="user">
      <section aria-labelledby="workspace-heading" className="overflow-x-clip border-b border-border/70 bg-surface">
        <div className="mx-auto w-full max-w-6xl px-5 py-14 md:px-8 md:py-20">
          <div className="mx-auto max-w-2xl text-center">
            <p className="eyebrow text-primary">Inside the workspace</p>
            <h2
              id="workspace-heading"
              className="mt-2.5 font-heading text-2xl font-bold tracking-tight text-navy text-balance md:text-3xl"
            >
              Your brief. Your edits. Your control.
            </h2>
          </div>

          <div ref={ref} className="mt-12 space-y-12 md:mt-14 md:space-y-16">
            {features.map((feature, index) => (
              <motion.div
                key={feature.title}
                initial={{ opacity: 0, y: 18 }}
                animate={inView ? { opacity: 1, y: 0 } : { opacity: 0, y: 18 }}
                transition={{ duration: 0.48, delay: index * 0.1, ease: EASE }}
                className="grid items-center gap-7 md:grid-cols-2 md:gap-10 lg:gap-14"
              >
                <div className={feature.reverse ? 'md:order-2' : undefined}>
                  <p className="eyebrow text-primary">{feature.eyebrow}</p>
                  <h3 className="mt-2 font-heading text-xl font-bold tracking-tight text-navy sm:text-2xl">
                    {feature.title}
                  </h3>
                  <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground sm:text-base">
                    {feature.description}
                  </p>
                </div>
                <div className={feature.reverse ? 'md:order-1' : undefined}>{feature.mock}</div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>
    </MotionConfig>
  )
}
