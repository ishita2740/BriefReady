'use client'

import { useEffect } from 'react'
import { CircleAlert, RotateCcw } from 'lucide-react'
import { Button, buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'
import Link from 'next/link'

export default function GlobalError({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error('[briefready] unexpected page error', error)
  }, [error])

  return (
    <div className="flex min-h-dvh items-center justify-center bg-surface px-5 py-16">
      <div className="w-full max-w-md rounded-3xl border border-border bg-card px-6 py-10 text-center shadow-[0_30px_80px_-56px_rgba(9,47,104,0.6)]">
        <div className="mx-auto flex size-12 items-center justify-center rounded-2xl bg-status-missing-bg" aria-hidden="true">
          <CircleAlert className="size-5 text-status-missing" />
        </div>
        <h1 className="mt-5 font-heading text-2xl font-bold tracking-tight text-navy">Something went wrong</h1>
        <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
          This page hit an unexpected error. Your saved briefs are untouched — try again, or head back to My Briefs.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Button onClick={reset} className="h-10 rounded-xl px-4 text-sm font-semibold">
            <RotateCcw className="size-4" aria-hidden="true" />
            Try again
          </Button>
          <Link href="/briefs" className={cn(buttonVariants({ variant: 'outline' }), 'h-10 rounded-xl px-4 text-sm')}>
            Go to My Briefs
          </Link>
        </div>
      </div>
    </div>
  )
}
