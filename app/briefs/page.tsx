import type { Metadata } from 'next'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { BriefsView } from '@/components/briefs/briefs-view'

export const metadata: Metadata = {
  title: 'My Briefs',
  description: 'Every client request you have analysed with BriefReady, with its analysis, checklist and questions.',
}

export default function BriefsPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader />

      <main className="hero-wash flex-1">
        <BriefsView />
      </main>

      <SiteFooter />
    </div>
  )
}
