import type { Metadata, Viewport } from 'next'
import { Inter, Plus_Jakarta_Sans } from 'next/font/google'
import { Toaster } from '@/components/ui/sonner'
import './globals.css'

const inter = Inter({
  subsets: ['latin'],
  variable: '--font-inter',
  display: 'swap',
})

const jakarta = Plus_Jakarta_Sans({
  subsets: ['latin'],
  variable: '--font-jakarta',
  display: 'swap',
  weight: ['500', '600', '700', '800'],
})

export const metadata: Metadata = {
  title: {
    default: 'BriefReady — Turn client requests into clear project briefs',
    template: '%s · BriefReady',
  },
  description:
    'BriefReady analyses messy client requests and turns them into evidence-backed requirements, missing-decision checklists, clarification questions and a clean, editable project brief.',
  applicationName: 'BriefReady',
  icons: {
    icon: [{ url: '/briefready-mark.png', type: 'image/png', sizes: '512x512' }],
    apple: [{ url: '/apple-icon.png', sizes: '180x180' }],
  },
  openGraph: {
    title: 'BriefReady — Turn client requests into clear project briefs',
    description:
      'Paste what your client asked for. Get confirmed requirements with quotes, a gap checklist, client questions and an editable brief you can send back.',
    siteName: 'BriefReady',
    type: 'website',
  },
}

export const viewport: Viewport = {
  themeColor: '#ffffff',
  colorScheme: 'light',
  width: 'device-width',
  initialScale: 1,
  userScalable: true,
}

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" data-scroll-behavior="smooth" className={`${inter.variable} ${jakarta.variable} bg-background`}>
      <body className="min-h-dvh bg-background font-sans text-foreground antialiased">
        {children}
        <Toaster position="bottom-right" />
      </body>
    </html>
  )
}
