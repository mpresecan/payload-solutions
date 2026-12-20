import {
  INDEPENDENCE_NOTICE,
  PAYLOAD_TRADEMARK_ATTRIBUTION,
  X_URL,
  brands,
} from '@payload-solutions/brand'
import { FooterWordmark } from '@payload-solutions/brand/footer-wordmark'
import { GridColumns } from '@payload-solutions/brand/grid-columns'
import { GridCross } from '@payload-solutions/brand/crosshairs'
import { ManageConsentButton } from '@payload-solutions/consent-react'

import { Reveal } from '@/components/reveal'
import { ThemeToggle } from '@/components/theme-toggle'

const solutions = brands.solutions

/*
  Same shape as payloadstack.com's footer, which is built to payloadcms.com's: four equal
  columns flush on the grid lines, the lattice running the full height, 12px/0.25em uppercase
  headings with a 72px drop to the first link, 16px links in full --fg, the theme control in
  the last column, and the oversized lockup closing the page. The trademark attribution is
  ours to carry and sits under the columns as a quiet line.
*/
interface FooterLink {
  label: string
  href: string
  soon?: boolean
}

const COLUMNS: Array<{ title: string; links: FooterLink[]; theme?: boolean }> = [
  {
    title: 'Products',
    links: [
      { label: 'Payload Stack', href: brands.stack.url },
      { label: 'Payload Stack Pro', href: '/pro' },
      { label: 'Payload Clock', href: brands.clock.url, soon: true },
      { label: 'Plugins', href: '/#plugins' },
      { label: 'Roadmap', href: '/#roadmap' },
    ],
  },
  {
    title: 'Resources',
    links: [
      { label: 'Documentation', href: '/docs' },
      { label: 'Payload Stack docs', href: '/docs/payload-stack' },
      { label: 'Plugin docs', href: '/docs/plugins' },
      { label: 'MIT License', href: `${solutions.github}/blob/main/LICENSE` },
    ],
  },
  {
    title: 'Company',
    links: [
      { label: 'Start a project', href: '/#contact' },
      { label: 'Case studies', href: '/case-studies' },
      { label: 'Payload CMS', href: 'https://payloadcms.com' },
      { label: 'Better Auth', href: 'https://better-auth.com' },
    ],
  },
  {
    title: 'Stay connected',
    links: [
      { label: 'GitHub', href: solutions.github },
      { label: 'X', href: X_URL },
    ],
    theme: true,
  },
]

const LEGAL_LINKS: FooterLink[] = [
  { label: 'Privacy', href: '/legal/privacy' },
  { label: 'Cookies', href: '/legal/cookies' },
  { label: 'Terms', href: '/legal/terms' },
]

export function SiteFooter({ className }: { className?: string } = {}) {
  return (
    /* z-10 lifts the footer level with the content above it (relative z-10), so the top half
       of the GridCross on its top rule is not painted over. Nothing else overlaps. */
    <footer className={`relative isolate z-10 hairline-t pt-20 lg:pt-32 ${className ?? ''}`}>
      <GridCross line={1} />
      <GridColumns fadeBottom />

      <div className="container-content">
        <div className="grid grid-cols-1 gap-y-14 sm:grid-cols-2 lg:grid-cols-4">
          {COLUMNS.map((col, i) => (
            <Reveal key={col.title} index={i} className="lg:pr-8">
              <h2 className="footer-heading">{col.title}</h2>
              {/* 72px from heading to first link at desktop, measured off payloadcms.com;
                  tightened on phones, where four stacked columns would otherwise sprawl. */}
              <ul className="mt-6 flex flex-col items-start gap-3.5 text-base lg:mt-[4.5rem] lg:gap-4">
                {col.links.map((l) => (
                  <li key={l.label}>
                    <a
                      href={l.href}
                      className="text-fg transition-colors hover:text-accent"
                      {...(/^https?:/.test(l.href)
                        ? { target: '_blank', rel: 'noreferrer noopener' }
                        : {})}
                    >
                      {l.label}
                      {l.soon ? (
                        <span className="ml-2 font-mono text-[0.625rem] uppercase tracking-[0.12em] text-fg-subtle">
                          soon
                        </span>
                      ) : null}
                    </a>
                  </li>
                ))}
                {col.theme ? (
                  <li>
                    <ThemeToggle variant="row" />
                  </li>
                ) : null}
              </ul>
            </Reveal>
          ))}
        </div>

        {/* Two columns rather than three, so the attribution crosses one grid line instead of
            two; the copyright keeps the last column, under the theme control. */}
        <div className="grid grid-cols-1 gap-y-4 pb-16 pt-16 text-[0.8125rem] leading-relaxed text-fg-subtle sm:grid-cols-2 lg:grid-cols-4 lg:pt-20">
          <p className="lg:col-span-2 lg:pr-8">
            {PAYLOAD_TRADEMARK_ATTRIBUTION} {INDEPENDENCE_NOTICE}
          </p>
          {/* Legal pages are managed under Privacy → Legal pages. The cookie settings control is
              always here because withdrawing consent has to be as easy as giving it. */}
          <ul className="flex flex-wrap gap-x-4 gap-y-1 lg:pr-8">
            {LEGAL_LINKS.map((l) => (
              <li key={l.href}>
                <a href={l.href} className="transition-colors hover:text-fg">
                  {l.label}
                </a>
              </li>
            ))}
            <li>
              <ManageConsentButton className="cursor-pointer transition-colors hover:text-fg">
                Cookie settings
              </ManageConsentButton>
            </li>
          </ul>
          <p>
            MIT licensed. Copyright {new Date().getFullYear()} Payload Solutions.
          </p>
        </div>
      </div>

      <FooterWordmark brand="solutions" />
    </footer>
  )
}
