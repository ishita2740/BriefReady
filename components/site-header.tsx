'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Menu, Plus } from 'lucide-react'
import { BrandLogo } from '@/components/brand/logo'
import { NAV_ITEMS, isNavActive } from '@/components/nav-config'
import { Button, buttonVariants } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

export function SiteHeader() {
  const pathname = usePathname()
  const [menuOpen, setMenuOpen] = useState(false)

  return (
    <header className="sticky top-0 z-40 border-b border-border/70 bg-background/85 backdrop-blur-md">
      <div className="mx-auto flex h-16 w-full max-w-6xl items-center justify-between gap-3 px-5 md:px-8">
        <BrandLogo priority />

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {NAV_ITEMS.map((item) => {
            const active = isNavActive(pathname, item.href)
            return (
              <Link
                key={item.href}
                href={item.href}
                aria-current={active ? 'page' : undefined}
                className={cn(
                  'rounded-lg px-3.5 py-2 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
                  active ? 'bg-secondary text-navy' : 'text-muted-foreground hover:bg-muted hover:text-navy',
                )}
              >
                {item.label}
              </Link>
            )
          })}
        </nav>

        <div className="flex items-center gap-2">
          <Link
            href="/#new-brief"
            className={cn(
              buttonVariants({ variant: 'default' }),
              'hidden h-10 rounded-xl px-4 text-sm font-semibold shadow-[0_12px_24px_-14px_rgba(8,117,232,0.9)] sm:inline-flex',
            )}
          >
            <Plus className="size-4" aria-hidden="true" />
            New Brief
          </Link>

          <Sheet open={menuOpen} onOpenChange={setMenuOpen}>
            <SheetTrigger
              render={<Button variant="outline" size="icon" className="size-10 rounded-xl md:hidden" />}
              aria-label="Open navigation menu"
            >
              <Menu className="size-5" aria-hidden="true" />
            </SheetTrigger>
            <SheetContent side="right" className="w-[300px] gap-0 bg-background">
              <SheetHeader className="border-b border-border/70 p-5">
                <SheetTitle className="sr-only">Navigation menu</SheetTitle>
                <SheetDescription className="sr-only">Navigate BriefReady</SheetDescription>
                <BrandLogo href={null} className="h-9 w-auto self-start" />
              </SheetHeader>
              <nav aria-label="Mobile" className="flex flex-col gap-1 p-4">
                {NAV_ITEMS.map((item) => {
                  const active = isNavActive(pathname, item.href)
                  const Icon = item.icon
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      onClick={() => setMenuOpen(false)}
                      aria-current={active ? 'page' : undefined}
                      className={cn(
                        'flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition-colors',
                        active ? 'bg-secondary text-navy' : 'text-muted-foreground hover:bg-muted hover:text-navy',
                      )}
                    >
                      <Icon className="size-4" aria-hidden="true" />
                      {item.label}
                    </Link>
                  )
                })}
              </nav>
              <div className="mt-auto border-t border-border/70 p-4">
                <Link
                  href="/#new-brief"
                  onClick={() => setMenuOpen(false)}
                  className={cn(buttonVariants({ variant: 'default' }), 'h-11 w-full rounded-xl text-sm font-semibold')}
                >
                  <Plus className="size-4" aria-hidden="true" />
                  New Brief
                </Link>
              </div>
            </SheetContent>
          </Sheet>
        </div>
      </div>
    </header>
  )
}
