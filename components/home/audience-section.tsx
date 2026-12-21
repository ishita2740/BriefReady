'use client'

import type { CSSProperties, ReactNode } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  Check,
  FileText,
  FolderKanban,
  Inbox,
  ListChecks,
  MessageSquareText,
} from 'lucide-react'
import { buttonVariants } from '@/components/ui/button'
import { AUDIENCES } from '@/lib/content/scope'
import { useInView } from '@/lib/client/use-in-view'
import { cn } from '@/lib/utils'

const PROP_CARD_SHADOW = 'shadow-[0_10px_24px_-18px_rgba(9,47,104,0.55)]'
const OUTPUT_CARD_SHADOW = 'shadow-[0_14px_30px_-20px_rgba(8,117,232,0.6)]'

function Stage({ children }: { children: ReactNode }) {
  return (
    <div aria-hidden="true" className="aud-stage relative flex h-36 items-center overflow-hidden rounded-xl border border-border/70 px-3">
      {children}
    </div>
  )
}

function Line({ className }: { className?: string }) {
  return <span className={cn('h-1.5 rounded-full bg-border', className)} />
}

function Tick({ index }: { index: number }) {
  return (
    <span
      style={{ '--t': index } as CSSProperties}
      className="aud-tick flex size-3.5 shrink-0 items-center justify-center rounded-full bg-secondary text-primary"
    >
      <Check className="size-2.5" strokeWidth={3} />
    </span>
  )
}

function FreelancerVisual() {
  return (
    <Stage>
      <div className="flex w-full items-center gap-1.5 transition-transform duration-500 group-hover:scale-[1.03]">
        <div className={cn('aud-float flex min-w-0 flex-1 flex-col gap-1.5 rounded-xl rounded-bl-sm border border-border bg-card p-2.5', PROP_CARD_SHADOW)}>
          <div className="flex items-center gap-1.5">
            <span className="flex size-5 shrink-0 items-center justify-center rounded-full bg-secondary text-primary">
              <MessageSquareText className="size-3" />
            </span>
            <Line className="w-8" />
          </div>
          <Line className="w-full" />
          <Line className="w-4/5" />
          <Line className="w-3/5" />
        </div>

        <ArrowRight className="aud-nudge size-3.5 shrink-0 text-primary" />

        <div
          style={{ '--d': '0.9s' } as CSSProperties}
          className={cn('aud-float flex min-w-0 flex-[1.15] flex-col gap-1.5 rounded-xl border border-primary/25 bg-card p-2.5', OUTPUT_CARD_SHADOW)}
        >
          <div className="flex items-center justify-between">
            <span className="h-1.5 w-9 rounded-full bg-primary/70" />
            <FileText className="size-3 shrink-0 text-primary" />
          </div>
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex items-center gap-1.5">
              <Tick index={row} />
              <Line className={row === 0 ? 'w-full' : row === 1 ? 'w-5/6' : 'w-2/3'} />
            </div>
          ))}
        </div>
      </div>
    </Stage>
  )
}

function AgencyVisual() {
  return (
    <Stage>
      <div className="flex w-full items-center gap-1.5 transition-transform duration-500 group-hover:scale-[1.03]">
        <div className="flex w-[33%] min-w-0 flex-col gap-1.5">
          {[0, 1, 2].map((doc) => (
            <div
              key={doc}
              style={{ '--i': doc } as CSSProperties}
              className={cn('aud-bob flex min-w-0 items-center gap-1 rounded-lg border border-border bg-card px-1.5 py-1.5 shadow-sm', PROP_CARD_SHADOW)}
            >
              <FileText className="size-3 shrink-0 text-primary" />
              <Line className="w-full bg-muted-foreground/20" />
            </div>
          ))}
        </div>

        <svg viewBox="0 0 64 88" preserveAspectRatio="none" className="h-[88px] min-w-0 flex-1" aria-hidden="true">
          <path d="M0 14 C 32 14 32 44 64 44" className="aud-wire" />
          <path d="M0 44 L 64 44" className="aud-wire" />
          <path d="M0 74 C 32 74 32 44 64 44" className="aud-wire" />
          <path d="M0 14 C 32 14 32 44 64 44" className="aud-wire-flow" />
          <path d="M0 44 L 64 44" className="aud-wire-flow" />
          <path d="M0 74 C 32 74 32 44 64 44" className="aud-wire-flow" />
        </svg>

        <div
          style={{ '--d': '0.6s' } as CSSProperties}
          className={cn('aud-float flex w-[36%] min-w-0 flex-col gap-1.5 rounded-xl border border-primary/30 bg-card p-2', OUTPUT_CARD_SHADOW)}
        >
          <div className="flex items-center gap-1">
            <FolderKanban className="size-3.5 shrink-0 text-primary" />
            <span className="h-1.5 w-8 rounded-full bg-primary/60" />
          </div>
          <div className="grid grid-cols-2 gap-1">
            {[0, 1, 2, 3].map((tile) => (
              <span
                key={tile}
                style={{ '--i': tile } as CSSProperties}
                className="aud-tile h-4 rounded-md border border-border bg-secondary"
              />
            ))}
          </div>
        </div>
      </div>
    </Stage>
  )
}

function ProductTeamVisual() {
  return (
    <Stage>
      <div className="flex w-full items-center gap-1.5 transition-transform duration-500 group-hover:scale-[1.03]">
        <div className={cn('aud-float flex min-w-0 flex-1 flex-col gap-1.5 rounded-xl rounded-tl-sm border border-border bg-card p-2.5', PROP_CARD_SHADOW)}>
          <div className="flex items-center gap-1.5">
            <Inbox className="size-3 shrink-0 text-primary" />
            <Line className="w-9 bg-muted-foreground/25" />
          </div>
          <Line className="w-full" />
          <Line className="w-5/6" />
          <Line className="w-2/3" />
        </div>

        <ArrowRight className="aud-nudge size-3.5 shrink-0 text-primary" />

        <div
          style={{ '--d': '0.8s' } as CSSProperties}
          className={cn('aud-float flex min-w-0 flex-[1.15] flex-col gap-1.5 rounded-xl border border-primary/25 bg-card p-2.5', OUTPUT_CARD_SHADOW)}
        >
          <div className="flex items-center justify-between">
            <span className="h-1.5 w-8 rounded-full bg-primary/70" />
            <ListChecks className="size-3 shrink-0 text-primary" />
          </div>
          {[0, 1, 2].map((row) => (
            <div key={row} className="flex items-center gap-1.5">
              <Tick index={row} />
              <Line className={row === 0 ? 'flex-1' : row === 1 ? 'w-5/6' : 'w-2/3'} />
              <span
                className={cn(
                  'size-1.5 shrink-0 rounded-full',
                  row === 0 ? 'bg-primary' : row === 1 ? 'bg-sky' : 'bg-border',
                )}
              />
            </div>
          ))}
        </div>
      </div>
    </Stage>
  )
}

const AUDIENCE_VISUALS: Record<string, () => ReactNode> = {
  freelancers: FreelancerVisual,
  agencies: AgencyVisual,
  'product-teams': ProductTeamVisual,
}

export function AudienceSection() {
  const { ref, inView } = useInView<HTMLUListElement>()

  return (
    <section aria-labelledby="audience-heading" className="bg-background">
      <div className="mx-auto w-full max-w-6xl px-5 py-11 md:px-8 md:py-14">
        <div className="mx-auto max-w-2xl text-center">
          <p className="eyebrow text-primary">Who it is for</p>
          <h2
            id="audience-heading"
            className="mt-2.5 font-heading text-2xl font-bold tracking-tight text-navy text-balance md:text-3xl"
          >
            For the people who turn vague requests into shipped work
          </h2>
          <p className="mx-auto mt-3 max-w-xl text-base leading-relaxed text-muted-foreground text-pretty">
            A clear brief protects your time, your margin and your client relationship — before the first kickoff call.
          </p>
          <Link
            href="/#new-brief"
            className={cn(
              buttonVariants({ variant: 'default' }),
              'mt-5 h-11 rounded-xl px-5 text-sm font-semibold shadow-[0_14px_28px_-16px_rgba(8,117,232,0.95)]',
            )}
          >
            Start with a client message
            <ArrowRight className="size-4" aria-hidden="true" />
          </Link>
        </div>

        <ul
          ref={ref}
          data-audience={inView ? 'in' : 'out'}
          className="mt-8 grid gap-4 md:grid-cols-3 md:gap-5"
        >
          {AUDIENCES.map((audience, index) => {
            const Visual = AUDIENCE_VISUALS[audience.id]
            return (
              <li
                key={audience.id}
                style={{ '--i': index } as CSSProperties}
                className="aud-card group flex flex-col rounded-2xl border border-border bg-card p-4 transition-all duration-300 hover:-translate-y-1 hover:border-primary/35 hover:shadow-[0_28px_55px_-34px_rgba(8,117,232,0.55)] md:p-5"
              >
                {Visual ? <Visual /> : null}
                <h3 className="mt-4 font-heading text-base font-bold text-navy">{audience.title}</h3>
                <p className="mt-1.5 text-sm leading-relaxed text-muted-foreground">{audience.description}</p>
              </li>
            )
          })}
        </ul>
      </div>
    </section>
  )
}
