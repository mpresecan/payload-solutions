import Link from 'next/link'
import { Logo } from '@payload-solutions/brand'

import { cn } from '@/lib/utils'

/**
 * The Payload Solutions lockup for the account area (sign-in, onboarding). A plain anchor, not a
 * client transition: the marketing site is a different root layout, so going there reloads anyway.
 */
export function StackLogo({ className, href = '/' }: { className?: string; href?: string }) {
  return (
    <Link href={href} className={cn('inline-flex items-center text-foreground', className)} aria-label="Payload Solutions home">
      <Logo brand="solutions" size={26} />
    </Link>
  )
}
