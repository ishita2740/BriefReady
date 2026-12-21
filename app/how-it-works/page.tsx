import type { Metadata } from 'next'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { HeroTransformation } from '@/components/how-it-works/hero-transformation'
import { ScopeTour } from '@/components/how-it-works/scope-tour'
import { AnalysisLabelsSection } from '@/components/how-it-works/analysis-labels-section'
import { TrustSection } from '@/components/how-it-works/trust-section'
import { WorkspaceShowcase } from '@/components/how-it-works/workspace-showcase'
import { buttonVariants } from '@/components/ui/button'
import { cn } from '@/lib/utils'

export const metadata: Metadata = {
  title: 'How It Works',
  description:
    'See how BriefReady turns a client message into evidence-checked requirements, a gap checklist, clarification questions and an editable project brief.',
}

export default function HowItWorksPage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader />

      <main className="flex-1">
        <HeroTransformation />
        <ScopeTour />
        <AnalysisLabelsSection />
        <TrustSection />
        <WorkspaceShowcase />

        <section aria-labelledby="cta-heading" className="hero-wash">
          <div className="mx-auto w-full max-w-4xl px-5 py-16 text-center md:px-8 md:py-20">
            <h2
              id="cta-heading"
              className="font-heading text-2xl font-extrabold tracking-tight text-navy text-balance sm:text-3xl md:text-4xl"
            >
              Ready to bring clarity to your next project?
            </h2>
            <p className="mx-auto mt-3.5 max-w-lg text-base leading-relaxed text-muted-foreground">
              Start with a client message and let BriefReady organise the rest.
            </p>
            <div className="mt-7 flex justify-center">
              <Link
                href="/#new-brief"
                className={cn(
                  buttonVariants({ variant: 'default' }),
                  'group h-12 rounded-xl bg-primary px-6 text-sm font-semibold text-white shadow-[0_14px_30px_-14px_rgba(8,117,232,0.85)] transition-all duration-200 hover:-translate-y-px hover:bg-[#0666CC] hover:shadow-[0_18px_34px_-14px_rgba(8,117,232,0.95)] active:translate-y-0',
                )}
              >
                Create your first brief
                <ArrowRight
                  className="size-4 transition-transform duration-200 group-hover:translate-x-0.5"
                  aria-hidden="true"
                />
              </Link>
            </div>
          </div>
        </section>
      </main>

      <SiteFooter />
    </div>
  )
}
