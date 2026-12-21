import Link from 'next/link'
import { BrandLogo } from '@/components/brand/logo'
import { NAV_ITEMS } from '@/components/nav-config'

export function SiteFooter() {
  const year = new Date().getFullYear()

  return (
    <footer className="border-t border-border bg-surface">
      <div className="mx-auto w-full max-w-6xl px-5 pt-8 pb-6 md:px-8">
        <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-col items-start gap-1.5">
            <BrandLogo className="h-9 w-auto" href={null} />
            <p className="text-xs leading-relaxed text-muted-foreground">
              Turning unclear requests into clearer project briefs.
            </p>
          </div>
          <nav aria-label="Footer" className="flex flex-wrap items-center gap-x-6 gap-y-2 text-sm font-medium text-muted-foreground">
            {NAV_ITEMS.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className="rounded-md transition-colors hover:text-navy focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none"
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>
        <div className="mt-6 border-t border-border/70 pt-4">
          <p className="text-xs text-muted-foreground">© {year} BriefReady. All rights reserved.</p>
        </div>
      </div>
    </footer>
  )
}
