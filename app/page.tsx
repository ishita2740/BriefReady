import { SiteHeader } from '@/components/site-header'
import { SiteFooter } from '@/components/site-footer'
import { AnalyzeForm } from '@/components/analyze-form'
import { ScopeFramework } from '@/components/home/scope-framework'
import { AudienceSection } from '@/components/home/audience-section'

export default function HomePage() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SiteHeader />

      <main className="flex-1">
        <section className="hero-wash">
          <div className="mx-auto w-full max-w-4xl px-5 pt-8 pb-10 md:px-8 md:pt-12 md:pb-12">
            <div className="mx-auto max-w-3xl text-center">
              <p className="eyebrow text-primary">Requirement intelligence for client work</p>
              <h1 className="mt-3 font-heading text-4xl leading-[1.05] font-extrabold tracking-tight text-navy text-balance sm:text-5xl md:text-6xl">
                Every great project starts with a clear brief.
              </h1>
              <p className="mx-auto mt-4 max-w-2xl text-base leading-relaxed text-muted-foreground text-pretty md:text-lg">
                Paste your client&apos;s message. BriefReady separates what they actually asked for from what is still
                missing — quoting their own words so nothing is invented, and turning the gaps into questions you can
                send back.
              </p>
            </div>

            <div className="mt-6 md:mt-7">
              <AnalyzeForm />
            </div>
          </div>
        </section>

        <ScopeFramework />
        <AudienceSection />
      </main>

      <SiteFooter />
    </div>
  )
}
