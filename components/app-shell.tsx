'use client'

import { useState } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { Menu, PanelLeftClose, PanelLeftOpen, Plus, ShieldCheck } from 'lucide-react'
import { BrandLogo } from '@/components/brand/logo'
import { NAV_ITEMS, isNavActive } from '@/components/nav-config'
import { Button, buttonVariants } from '@/components/ui/button'
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from '@/components/ui/sheet'
import { cn } from '@/lib/utils'

function NavLinks({
  pathname,
  collapsed = false,
  onNavigate,
}: {
  pathname: string
  collapsed?: boolean
  onNavigate?: () => void
}) {
  return (
    <nav aria-label="Workspace" className="flex flex-col gap-1">
      {NAV_ITEMS.map((item) => {
        const active = isNavActive(pathname, item.href)
        const Icon = item.icon
        return (
          <Link
            key={item.href}
            href={item.href}
            onClick={onNavigate}
            aria-current={active ? 'page' : undefined}
            title={collapsed ? item.label : undefined}
            className={cn(
              'flex h-10 items-center gap-3 rounded-xl px-3 text-sm font-medium transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50',
              collapsed && 'justify-center px-0',
              active ? 'bg-secondary text-navy' : 'text-muted-foreground hover:bg-muted hover:text-navy',
            )}
          >
            <Icon className={cn('size-[18px] shrink-0', active ? 'text-primary' : 'text-current')} aria-hidden="true" />
            {collapsed ? <span className="sr-only">{item.label}</span> : item.label}
          </Link>
        )
      })}
    </nav>
  )
}

export function AppShell({ children }: { children: React.ReactNode }) {
  const pathname = usePathname()
  const [collapsed, setCollapsed] = useState(false)
  const [mobileOpen, setMobileOpen] = useState(false)

  return (
    <div className="flex min-h-dvh bg-surface">
      <aside
        className={cn(
          'sticky top-0 hidden h-dvh shrink-0 flex-col border-r border-border/80 bg-background transition-[width] duration-200 md:flex',
          collapsed ? 'w-[76px]' : 'w-[268px]',
        )}
      >
        <div
          className={cn(
            'flex h-16 items-center border-b border-border/70',
            collapsed ? 'justify-center px-2' : 'justify-between px-4',
          )}
        >
          <BrandLogo priority href="/" compact={collapsed} className={collapsed ? undefined : 'h-9 w-auto'} />
          {!collapsed && (
            <Button
              variant="ghost"
              size="icon"
              onClick={() => setCollapsed(true)}
              aria-label="Collapse navigation"
              className="size-8 rounded-lg text-muted-foreground hover:text-navy"
            >
              <PanelLeftClose className="size-[18px]" aria-hidden="true" />
            </Button>
          )}
        </div>

        {collapsed && (
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCollapsed(false)}
            aria-label="Expand navigation"
            className="mx-auto mt-3 size-9 rounded-lg text-muted-foreground hover:text-navy"
          >
            <PanelLeftOpen className="size-[18px]" aria-hidden="true" />
          </Button>
        )}

        <div className={cn('pt-4', collapsed ? 'px-3' : 'px-4')}>
          <Link
            href="/#new-brief"
            title={collapsed ? 'New Brief' : undefined}
            className={cn(
              buttonVariants({ variant: 'default' }),
              'h-10 rounded-xl text-sm font-semibold shadow-[0_12px_24px_-14px_rgba(8,117,232,0.9)]',
              collapsed ? 'w-full justify-center px-0' : 'w-full',
            )}
          >
            <Plus className="size-4" aria-hidden="true" />
            {collapsed ? <span className="sr-only">New Brief</span> : 'New Brief'}
          </Link>
        </div>

        <div className={cn('mt-6 flex-1', collapsed ? 'px-3' : 'px-4')}>
          <NavLinks pathname={pathname} collapsed={collapsed} />
        </div>

        {!collapsed && (
          <div className="m-4 rounded-xl border border-border/80 bg-surface p-3.5">
            <div className="flex items-center gap-2 text-xs font-semibold text-navy">
              <ShieldCheck className="size-4 text-primary" aria-hidden="true" />
              Private workspace
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-muted-foreground">
              No account needed. Your briefs stay tied to this browser.
            </p>
          </div>
        )}
      </aside>

      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border/70 bg-background/90 px-4 backdrop-blur md:hidden">
          <BrandLogo className="h-8 w-auto" priority />
          <Sheet open={mobileOpen} onOpenChange={setMobileOpen}>
            <SheetTrigger
              render={<Button variant="outline" size="icon" className="size-10 rounded-xl" />}
              aria-label="Open navigation menu"
            >
              <Menu className="size-5" aria-hidden="true" />
            </SheetTrigger>
            <SheetContent side="left" className="w-[300px] gap-0 bg-background">
              <SheetHeader className="border-b border-border/70 p-5">
                <SheetTitle className="sr-only">Navigation menu</SheetTitle>
                <SheetDescription className="sr-only">Navigate BriefReady</SheetDescription>
                <BrandLogo href={null} className="h-9 w-auto self-start" />
              </SheetHeader>
              <div className="space-y-2 p-4">
                <Link
                  href="/#new-brief"
                  onClick={() => setMobileOpen(false)}
                  className={cn(buttonVariants({ variant: 'default' }), 'h-11 w-full rounded-xl text-sm font-semibold')}
                >
                  <Plus className="size-4" aria-hidden="true" />
                  New Brief
                </Link>
                <div className="pt-2">
                  <NavLinks pathname={pathname} onNavigate={() => setMobileOpen(false)} />
                </div>
              </div>
            </SheetContent>
          </Sheet>
        </header>

        <main className="flex-1">{children}</main>
      </div>
    </div>
  )
}
