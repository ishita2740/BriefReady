import type { Metadata } from 'next'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { BriefWorkspace } from '@/components/workspace/brief-workspace'

export const metadata: Metadata = {
  title: 'My Brief',
  description:
    'Evidence-checked project report with overview, requirements analysis, client questions, editable project document, risks and next steps.',
  robots: { index: false, follow: false },
}

export default async function BriefPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  return (
    <div className="flex min-h-dvh flex-col bg-surface">
      <SiteHeader />
      <main className="flex-1">
        <BriefWorkspace briefId={id} />
      </main>
      <SiteFooter />
    </div>
  )
}
