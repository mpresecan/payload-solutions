import Link from 'next/link'
import { ArrowRightIcon } from 'lucide-react'

type ProCtaProps = {
  /** The line that says what the reader gets. */
  title?: string
  /** One sentence under it. */
  children?: React.ReactNode
  label?: string
}

/**
 * The call to action in the Pro docs: one bordered block that sends the reader to /pro, where the
 * licence is claimed. Kept as a component so the offer's wording changes in one place when the
 * free period ends.
 */
export function ProCta({
  title = 'Pro is free during the alpha and beta',
  children = 'Sign in with GitHub and claim a licence. It costs nothing during the alpha and beta. The free licence ends when Pro is released.',
  label = 'Get your free licence',
}: ProCtaProps) {
  return (
    <aside className="not-prose my-8 border border-fd-border bg-fd-card p-6" data-brand="stack">
      <p className="font-mono text-xs tracking-widest text-fd-muted-foreground uppercase">Limited-time offer</p>
      <p className="mt-2 text-lg font-semibold text-fd-foreground">{title}</p>
      {/* A div: MDX wraps the text passed between the tags in its own paragraph. */}
      <div className="mt-2 max-w-[60ch] text-sm leading-relaxed text-fd-muted-foreground [&_p]:m-0">{children}</div>
      <Link
        href="/pro"
        className="mt-5 inline-flex h-10 items-center gap-2 bg-fd-foreground px-4 text-sm font-medium text-fd-background no-underline transition-opacity hover:opacity-85"
      >
        {label}
        <ArrowRightIcon className="size-4" />
      </Link>
    </aside>
  )
}
