import Link from 'next/link'
import { ArrowRight, Compass } from 'lucide-react'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export default function NotFound() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader />
      <main className="hero-wash flex flex-1 items-center">
        <div className="mx-auto flex w-full max-w-xl flex-col items-center px-5 py-20 text-center md:py-28">
          <div className="flex size-12 items-center justify-center rounded-2xl bg-secondary" aria-hidden="true">
            <Compass className="size-5 text-primary" />
          </div>
          <p className="eyebrow mt-5 text-primary">Page not found</p>
          <h1 className="mt-2 font-heading text-3xl font-extrabold tracking-tight text-navy text-balance sm:text-4xl">
            This page isn&apos;t part of the brief.
          </h1>
          <p className="mt-3 max-w-md text-sm leading-relaxed text-muted-foreground md:text-base">
            The link may be broken, or the page may have moved. Your saved briefs are safe in My Briefs.
          </p>
          <div className="mt-7 flex flex-wrap justify-center gap-2">
            <Link
              href="/"
              className={cn(
                buttonVariants({ variant: 'default' }),
                'h-11 rounded-xl px-5 text-sm font-semibold shadow-[0_14px_28px_-16px_rgba(8,117,232,0.95)]',
              )}
            >
              Back to home
              <ArrowRight className="size-4" aria-hidden="true" />
            </Link>
            <Link
              href="/briefs"
              className={cn(buttonVariants({ variant: 'outline' }), 'h-11 rounded-xl px-5 text-sm')}
            >
              Go to My Briefs
            </Link>
          </div>
        </div>
      </main>
      <SiteFooter />
    </div>
  )
}
