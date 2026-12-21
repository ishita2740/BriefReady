'use client'

import { Check } from 'lucide-react'
import { cn } from '@/lib/utils'

export type AiOrbState = 'ready' | 'analysing' | 'saving' | 'saved'

type AiOrbProps = {
  state?: AiOrbState
  size?: 'sm' | 'md' | 'lg'
  className?: string
  label?: string
}

const SIZE_MAP = {
  sm: { outer: 'size-8', ring: 'inset-[-3px]', core: 'size-5', icon: 'size-3' },
  md: { outer: 'size-12', ring: 'inset-[-4px]', core: 'size-8', icon: 'size-4' },
  lg: { outer: 'size-16', ring: 'inset-[-5px]', core: 'size-11', icon: 'size-5' },
}

/**
 * Minimal, sophisticated abstract AI orb in soft lavender and indigo.
 * Purely visual — respects prefers-reduced-motion and stays unobtrusive.
 */
export function AiOrb({ state = 'ready', size = 'md', className, label }: AiOrbProps) {
  const dims = SIZE_MAP[size]
  const isActive = state === 'analysing' || state === 'saving'
  const isSaved = state === 'saved'

  return (
    <div
      aria-label={label ?? (isActive ? 'AI processing' : isSaved ? 'Changes saved' : 'AI analysis ready')}
      role="img"
      className={cn('relative inline-flex shrink-0 items-center justify-center', dims.outer, className)}
    >
      {/* Soft breathing outer aura */}
      <span
        aria-hidden="true"
        className={cn(
          'br-orb-breathe absolute inset-0 rounded-full blur-[10px]',
          isSaved
            ? 'bg-teal-400/35'
            : isActive
              ? 'bg-indigo-500/45'
              : 'bg-gradient-to-tr from-indigo-400/35 via-violet-300/35 to-sky-300/30',
        )}
      />

      {/* Subtle orbiting ring when analysing / saving */}
      <span
        aria-hidden="true"
        className={cn(
          'absolute rounded-full border border-indigo-300/45',
          dims.ring,
          isActive && 'br-orb-spin border-t-indigo-500 border-r-violet-400',
          !isActive && 'opacity-60',
        )}
      />

      {/* Core layered orb */}
      <span
        aria-hidden="true"
        className={cn(
          'relative flex items-center justify-center rounded-full shadow-[0_6px_18px_-6px_rgba(79,70,229,0.55),inset_0_1px_2px_rgba(255,255,255,0.65)] transition-all duration-300',
          dims.core,
          !isActive && 'br-orb-float',
          isSaved
            ? 'bg-gradient-to-br from-teal-500 via-teal-400 to-emerald-400'
            : 'bg-gradient-to-br from-indigo-600 via-indigo-500 to-violet-300',
        )}
      >
        {/* Subtle specular highlight */}
        <span
          aria-hidden="true"
          className="absolute top-[16%] left-[18%] h-[28%] w-[36%] -rotate-20 rounded-full bg-white/45 blur-[1px]"
        />
        {isSaved && (
          <Check className={cn('relative text-white stroke-[3]', dims.icon)} aria-hidden="true" />
        )}
      </span>
    </div>
  )
}
