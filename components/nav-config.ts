import { BookOpen, FolderOpen, House, type LucideIcon } from 'lucide-react'

export type NavItem = {
  href: string
  label: string
  icon: LucideIcon
}

export const NAV_ITEMS: NavItem[] = [
  { href: '/', label: 'Home', icon: House },
  { href: '/briefs', label: 'My Briefs', icon: FolderOpen },
  { href: '/how-it-works', label: 'How It Works', icon: BookOpen },
]

export function isNavActive(pathname: string, href: string) {
  if (href === '/') return pathname === '/'
  // A single brief workspace belongs to the My Briefs section.
  if (href === '/briefs') return pathname === '/briefs' || pathname.startsWith('/brief/')
  return pathname === href || pathname.startsWith(`${href}/`)
}
