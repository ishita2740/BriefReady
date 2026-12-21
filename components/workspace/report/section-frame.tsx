'use client'

import type { ReactNode } from 'react'
import { motion } from 'framer-motion'
import { AiOrb } from '@/components/workspace/report/ai-orb'
import { cn } from '@/lib/utils'

type ReportSectionProps = {
  id: string
  number: string
  title: string
  subtitle?: string
  action?: ReactNode
  children: ReactNode
  className?: string
}

const EASE = [0.22, 1, 0.36, 1] as const

export function ReportSection({
  id,
  number,
  title,
  subtitle,
  action,
  children,
  className,
}: ReportSectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className={cn('scroll-mt-52 space-y-7 md:space-y-8', className)}
    >
      {/* Unified Section Header Banner */}
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.38, ease: EASE }}
        className="rounded-2xl border border-indigo-100 bg-gradient-to-br from-white via-[#FAF9FF] to-[#F3F4FF] p-5 shadow-[0_14px_40px_-28px_rgba(79,70,229,0.28)] sm:p-7"
      >
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 flex-1">
            <span className="inline-flex items-center gap-1.5 rounded-full border border-indigo-200/80 bg-indigo-50/80 px-2.5 py-0.5 text-[11px] font-semibold tracking-wider text-indigo-700 uppercase">
              Section {number}
            </span>
            <h2
              id={`${id}-heading`}
              className="mt-3 font-heading text-2xl font-extrabold tracking-tight text-slate-900 sm:text-3xl"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-1.5 max-w-2xl text-sm leading-relaxed text-slate-600">{subtitle}</p>
            )}
            {action && <div className="mt-4 flex flex-wrap items-center gap-2">{action}</div>}
          </div>
          <div className="hidden self-start sm:block sm:self-center">
            <AiOrb state="ready" size="lg" />
          </div>
        </div>
      </motion.div>

      {/* Section Content Card */}
      <div className="rounded-2xl border border-slate-200/85 bg-white p-5 shadow-[0_12px_36px_-26px_rgba(15,23,42,0.16)] sm:p-7 md:p-8">
        {children}
      </div>
    </section>
  )
}
