import type { Metadata } from 'next'
import { NPX_COMMAND, X_HANDLE, brands } from '@payload-solutions/brand'
import { JsonLd, ORGANIZATION_ID } from '@payload-solutions/brand/json-ld'
import { CrtGrain } from '@payload-solutions/brand/crt-grain'
import { GridCross } from '@payload-solutions/brand/crosshairs'
import { GridColumns } from '@payload-solutions/brand/grid-columns'
import { ActionRow, Eyebrow, SectionHead } from '@payload-solutions/brand/lattice'
import { SplitLoad } from '@payload-solutions/brand/split-load'
import { ThemeBand } from '@payload-solutions/brand/theme-band'

import { CopyCommand } from '@/components/copy-command'
import { Reveal } from '@/components/reveal'
import { Button } from '@/components/site-button'
import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'
import { StatusChip } from '@/components/status-chip'
import { PRO_AVAILABLE, PRO_SOFTWARE_ID, PRO_VERTICALS } from '@/lib/pro'
import { WaitlistForm } from '@/sections/pro/waitlist-form'

const stack = brands.stack

const TITLE = 'Payload Stack Pro: SaaS products as code'
const DESCRIPTION =
  'Payload Stack Pro adds a finished product to Payload Stack as source code you own. The AI chat app is in alpha, with a free licence for a limited time.'

export const metadata: Metadata = {
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: '/pro' },
  // openGraph and twitter replace the layout's objects rather than merging, so everything they
  // carry is restated (see the docs page). The image is ./opengraph-image.tsx.
  openGraph: { type: 'website', siteName: brands.solutions.name, url: '/pro', title: TITLE, description: DESCRIPTION },
  twitter: { card: 'summary_large_image', site: X_HANDLE, creator: X_HANDLE, title: TITLE, description: DESCRIPTION },
}

const FREE = [
  'Better Auth sign-in, organizations and roles',
  'Stripe plans and the customer portal',
  'A shadcn dashboard, account and settings pages',
  'Transactional emails, scheduled jobs, cookie consent',
  'Tests across every stack.config.ts option',
]

const STEPS = [
  {
    title: 'Run the command you already know',
    body: 'create-payload-stack asks one more question at the end: which Pro vertical to add. For a project you already have, the same command has a pro add subcommand.',
  },
  {
    title: 'Sign in once, in your browser',
    body: 'The terminal opens payload.solutions. Sign in with GitHub, claim the free alpha licence and approve. The terminal carries on by itself.',
  },
  {
    title: 'Own every line',
    body: 'The vertical lands in your repository as ordinary Payload collections and Next.js pages, documented like the rest. No runtime dependency on us.',
  },
]

const OFFER = [
  'Every Pro vertical, starting with the AI chat app',
  'The source code, installed into your project',
  'Use it in your own products and in client work',
  'Valid through the alpha and beta',
]

const FAQ = [
  {
    q: 'Will Payload Stack stay free?',
    a: 'Yes. Payload Stack is MIT and keeps getting features. Pro is an extra layer of finished products on top of it, not a fence around what is free today.',
  },
  {
    q: 'Is it really free?',
    a: 'Yes, during the alpha and beta, and that is a limited time. No card is asked for. The free licence ends when Pro is released.',
  },
  {
    q: 'What happens when the free period ends?',
    a: 'The free licence ends with it. To keep downloading verticals and updates you will need a paid licence; pricing is not set yet.',
  },
  {
    q: 'What does alpha mean here?',
    a: 'The AI chat app works end to end and is tested on a fresh Payload Stack project, but options and file layout can still change, and some setups are not covered yet. The documentation says exactly what is tested.',
  },
  {
    q: 'I need a vertical that is not on the list.',
    a: 'Write it in the form, it counts as a vote. If you need it built now rather than later, we take on client projects on Payload Stack.',
  },
]

/**
 * Payload Stack Pro: the waitlist page. It lives on payload.solutions rather than
 * payloadstack.com because the licence will be bought through an account here; payloadstack.com
 * links in. The whole page carries the Stack accent (data-brand="stack"), so it reads as a
 * Payload Stack product on the umbrella site, as the Stack docs do.
 */
export default function ProPage() {
  return (
    <>
      {/* The offer says what the page says: €0 now, and not for ever. When Pro gets a price,
          change it here in the same commit as the copy. */}
      <JsonLd
        data={{
          '@context': 'https://schema.org',
          '@type': 'SoftwareApplication',
          '@id': PRO_SOFTWARE_ID,
          name: 'Payload Stack Pro',
          description: DESCRIPTION,
          url: `${brands.solutions.url}/pro`,
          applicationCategory: 'DeveloperApplication',
          operatingSystem: 'Any',
          creativeWorkStatus: 'Alpha',
          softwareRequirements: stack.name,
          softwareHelp: { '@type': 'CreativeWork', url: `${brands.solutions.docsUrl}/payload-stack-pro` },
          offers: {
            '@type': 'Offer',
            price: '0',
            priceCurrency: 'EUR',
            url: `${brands.solutions.url}/pro`,
            description: 'Free licence for a limited time, during the alpha and beta. It ends when Pro is released.',
          },
          publisher: { '@id': ORGANIZATION_ID },
        }}
      />
      <SiteHeader />
      <main id="main" className="flex-1" data-brand="stack">
        <ThemeBand theme="dark" as="div" className="relative -mt-header pt-header">
          <GridColumns fadeTop />
          <section className="container-content col-grid gap-y-12 py-16 sm:py-20 lg:py-28" aria-labelledby="pro-heading">
            <div className="reveal-load-group lg:col-span-2 lg:pr-12">
              <Eyebrow className="mb-7">Payload Stack Pro · Alpha · Free for a limited time</Eyebrow>
              <SplitLoad as="h1" id="pro-heading" className="display-xl text-balance">
                Start from the product, not the boilerplate.
              </SplitLoad>
              <p className="lead mt-7 max-w-[36rem] text-pretty">
                Payload Stack gives you sign-in, organizations and billing in one command. Pro adds
                the product on top, installed into your repository as code you own. The AI chat app
                is available now; a marketplace, a course platform and a feedback board follow.
              </p>
              <div className="mt-11 border-t border-border">
                <ActionRow href="/dashboard/license" meta="€0 during alpha and beta">
                  Get your free licence
                </ActionRow>
                <ActionRow href="/docs/payload-stack-pro">Read the documentation</ActionRow>
                <ActionRow href="#verticals">See the verticals</ActionRow>
                <ActionRow href={stack.url} meta="free, MIT">
                  What is in Payload Stack
                </ActionRow>
              </div>
            </div>
            <div id="offer" className="scroll-mt-header min-w-0 lg:col-span-2">
              <div className="border border-border bg-bg/60 p-6 backdrop-blur sm:p-8">
                <p className="label-mono text-accent">Limited-time offer</p>
                <p className="mt-4 flex items-baseline gap-3">
                  <span className="display-lg">€0</span>
                  <span className="text-fg-muted">during alpha and beta</span>
                </p>
                <ul className="mt-6 border-t border-border">
                  {OFFER.map((item) => (
                    <li key={item} className="border-b border-border py-3 text-[0.9375rem]">
                      {item}
                    </li>
                  ))}
                </ul>
                <div className="mt-7 flex flex-wrap items-center gap-3">
                  <Button href="/dashboard/license" variant="primary" size="lg">
                    Get your free licence
                  </Button>
                  <Button href="/docs/payload-stack-pro" variant="secondary" size="lg">
                    Read the docs
                  </Button>
                </div>
                <p className="mt-5 text-sm leading-relaxed text-fg-muted">
                  Sign in with GitHub, no card. The free licence covers the alpha and beta and ends when Pro is released.
                </p>
                <div className="mt-6 border-t border-border pt-6">
                  <p className="label-mono mb-3">Or start from the terminal</p>
                  <CopyCommand command={NPX_COMMAND} />
                </div>
              </div>
            </div>
          </section>
        </ThemeBand>

        <div className="relative z-10 bg-bg">
          <CrtGrain />
          <GridColumns />

          {/* The verticals: the vote the form asks for, explained. */}
          <section id="verticals" className="scroll-mt-header relative hairline-t py-section" aria-labelledby="verticals-heading">
            <GridCross line={2} />
            <div className="container-content">
              <Reveal>
                <SectionHead
                  id="verticals-heading"
                  eyebrow="The verticals"
                  title="Whole products, one scaffolding step away."
                  lead="Each vertical is weeks of work you would otherwise write on top of the boilerplate. The AI chat app is available now; the votes below decide what comes next."
                />
              </Reveal>
              <ul className="list-grid mt-14 col-grid">
                {PRO_VERTICALS.map((v, i) => (
                  <Reveal as="li" key={v.value} index={i} className="list-cell lg:col-span-2">
                    <div className="flex items-start justify-between gap-6">
                      <h3 className="display-sm">{v.label}</h3>
                      <StatusChip status={PRO_AVAILABLE.includes(v.value) ? 'alpha' : 'planned'} />
                    </div>
                    <p className="mt-3 max-w-[48ch] text-pretty leading-relaxed text-fg-muted">{v.summary}</p>
                    {PRO_AVAILABLE.includes(v.value) ? (
                      <p className="mt-4">
                        <a href={`/docs/payload-stack-pro/${v.value}`} className="prose-link">
                          Read the {v.label} docs
                        </a>
                      </p>
                    ) : null}
                  </Reveal>
                ))}
              </ul>
            </div>
          </section>

          {/* Free vs Pro: answer "why would I pay" before it is asked. */}
          <section className="relative hairline-t py-section" aria-labelledby="layers-heading">
            <GridCross line={4} />
            <div className="container-content col-grid gap-y-12">
              <Reveal className="lg:col-span-2 lg:pr-12">
                <SectionHead
                  id="layers-heading"
                  eyebrow="Two layers"
                  title="The foundation stays free. Pro is the floor above it."
                  lead="Every SaaS needs the same foundation, so that part is open source. What differs between products is the product itself, and that is what Pro scaffolds."
                />
              </Reveal>
              <Reveal className="min-w-0 lg:col-span-2 lg:pt-2">
                <p className="label-mono">Payload Stack · free, MIT</p>
                <ul className="mt-4 border-t border-border">
                  {FREE.map((item) => (
                    <li key={item} className="border-b border-border py-3.5 text-[0.9375rem]">
                      {item}
                    </li>
                  ))}
                </ul>
                <p className="label-mono mt-10">Payload Stack Pro · licence</p>
                <ul className="mt-4 border-t border-border">
                  {PRO_VERTICALS.map((v) => (
                    <li key={v.value} className="border-b border-border py-3.5 text-[0.9375rem]">
                      {v.label}
                    </li>
                  ))}
                  <li className="border-b border-border py-3.5 text-[0.9375rem] text-fg-muted">
                    More, in the order you vote for them
                  </li>
                </ul>
                <p className="mt-6 font-mono text-sm text-fg-muted">{NPX_COMMAND}</p>
              </Reveal>
            </div>
          </section>

          {/* How it will work. */}
          <section className="relative hairline-t py-section" aria-labelledby="how-heading">
            <GridCross line={1} />
            <div className="container-content">
              <Reveal>
                <SectionHead id="how-heading" eyebrow="How it works" title="One licence, the command you already use." />
              </Reveal>
              <ol className="list-grid mt-14 col-grid">
                {STEPS.map((step, i) => (
                  <Reveal as="li" key={step.title} index={i} className={`list-cell ${i === 0 ? 'lg:col-span-2' : ''}`}>
                    <p className="label-mono">0{i + 1}</p>
                    <h3 className="display-sm mt-4">{step.title}</h3>
                    <p className="mt-3 max-w-[42ch] text-pretty leading-relaxed text-fg-muted">{step.body}</p>
                  </Reveal>
                ))}
              </ol>
            </div>
          </section>

          {/* Questions, then the second chance to sign up. */}
          <section className="relative hairline-t py-section" aria-labelledby="faq-heading">
            <GridCross line={4} />
            <div className="container-content col-grid gap-y-12">
              <div className="lg:col-span-2 lg:pr-12">
                <Reveal>
                  <SectionHead id="faq-heading" eyebrow="Questions" title="Before you start." />
                </Reveal>
                <dl className="mt-12">
                  {FAQ.map((item, i) => (
                    <Reveal key={item.q} index={i} className="border-t border-border py-6">
                      <dt className="display-sm">{item.q}</dt>
                      <dd className="mt-1.5 max-w-[46ch] text-pretty text-[0.9375rem] leading-relaxed text-fg-muted">
                        {item.a}
                      </dd>
                    </Reveal>
                  ))}
                </dl>
                <Reveal className="border-t border-border">
                  <ActionRow href="/#contact">Need it built now? Start a project</ActionRow>
                </Reveal>
              </div>
              <Reveal className="min-w-0 lg:col-span-2">
                <WaitlistForm id="closer" source="pro:closer" />
              </Reveal>
            </div>
          </section>
        </div>
      </main>
      <SiteFooter />
    </>
  )
}
