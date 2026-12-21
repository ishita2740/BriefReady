import Image from 'next/image'
import Link from 'next/link'
import { cn } from '@/lib/utils'

const LOGO_WIDTH = 1000
const LOGO_HEIGHT = 208

type BrandLogoProps = {
  className?: string
  compact?: boolean
  href?: string | null
  priority?: boolean
}

export function BrandLogo({ className, compact = false, href = '/', priority = false }: BrandLogoProps) {
  const image = compact ? (
    <span className={cn('relative block h-10 w-10 shrink-0 overflow-hidden rounded-lg', className)}>
      <Image
        src="/briefready-mark.png"
        alt={href ? '' : 'BriefReady'}
        width={512}
        height={512}
        priority={priority}
        className="h-full w-full object-contain mix-blend-multiply"
      />
    </span>
  ) : (
    <Image
      src="/briefready-logo.png"
      alt={href ? '' : 'BriefReady'}
      width={LOGO_WIDTH}
      height={LOGO_HEIGHT}
      priority={priority}
      className={cn('h-10 w-auto mix-blend-multiply', className)}
    />
  )

  if (!href) return image

  return (
    <Link
      href={href}
      aria-label="BriefReady home"
      className="inline-flex shrink-0 items-center rounded-xl outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
    >
      {image}
    </Link>
  )
}
