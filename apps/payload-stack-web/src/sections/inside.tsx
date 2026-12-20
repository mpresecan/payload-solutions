import type { ReactNode } from 'react'
import {
  Buildings,
  CreditCard,
  EnvelopeSimple,
  Fingerprint,
  Robot,
  ShieldCheck,
  SlidersHorizontal,
  SquaresFour,
} from '@phosphor-icons/react/dist/ssr'
import { brands } from '@payload-solutions/brand'
import { ProseLink, SectionHead } from '@payload-solutions/brand/lattice'
import { screens } from '@payload-solutions/brand/screens'
import { ThemedImage } from '@payload-solutions/brand/themed-image'
import { Reveal } from '@/components/reveal'
import { cn } from '@/lib/cn'

interface Cell {
  id: string
  icon: ReactNode
  title: string
  body: string
  /** The docs page that explains this part, under /docs/payload-stack. */
  docs?: { path: string; label: string }
  /** Width in grid columns. Rows must add up to 4 so every cell edge lands on a hairline. */
  span: 1 | 2 | 4
  tint?: boolean
  extra?: ReactNode
  /** A real screenshot, placed beside the copy (span 2) or below it (span 1). */
  media?: ReactNode
}

function Chips({ items }: { items: string[] }) {
  return (
    <ul className="mt-6 flex flex-wrap gap-2">
      {items.map((item) => (
        <li
          key={item}
          className="border border-border px-2.5 py-1.5 font-mono text-[0.6875rem] uppercase tracking-[0.1em] text-fg-muted"
        >
          {item}
        </li>
      ))}
    </ul>
  )
}

const CELLS: Cell[] = [
  {
    id: 'agents',
    docs: { path: 'agents', label: 'Agentic development docs' },
    icon: <Robot size={24} />,
    title: 'Built for the agents that will build on it',
    body: 'Every project ships the context a coding agent needs to work the way the template expects: AGENTS.md with the rules that are easy to break, task skills for collections, dashboard pages, emails, scheduled actions and tests, MCP servers for the running app, a real browser and the shadcn registry, and one pnpm verify that tells the agent whether its change holds.',
    span: 4,
    tint: true,
    extra: (
      <Chips
        items={['AGENTS.md', 'Claude Code', 'Codex', 'Cursor', 'Skills', 'MCP servers', 'pnpm verify']}
      />
    ),
    media: (
      <div className="flex h-full min-h-[16rem] items-center border-l border-t border-border bg-surface p-8">
        <pre className="code-block whitespace-pre text-[0.8125rem]">
          <code>
            <span className="tok-c">.claude/skills/</span>
            {'\n'}
            <span className="tok-c">├─ </span>
            <span className="tok-k">stack-collection</span>
            {'\n'}
            <span className="tok-c">├─ </span>
            <span className="tok-k">stack-dashboard-page</span>
            {'\n'}
            <span className="tok-c">├─ </span>
            <span className="tok-k">stack-email</span>
            {'\n'}
            <span className="tok-c">├─ </span>
            <span className="tok-k">stack-scheduled-action</span>
            {'\n'}
            <span className="tok-c">├─ </span>
            <span className="tok-k">stack-tests</span>
            {'\n'}
            <span className="tok-c">└─ </span>
            <span className="tok-k">payload</span>
          </code>
        </pre>
      </div>
    ),
  },
  {
    id: 'auth',
    docs: { path: 'authentication', label: 'Authentication docs' },
    icon: <Fingerprint size={24} />,
    title: 'Authentication that covers the admin too',
    body: 'Better Auth handles sign-in for your app and for the Payload admin. One session, one users collection, no bridging code.',
    span: 2,
    extra: (
      <Chips
        items={[
          'Email + password',
          'Magic link',
          'Passkeys',
          'TOTP 2FA',
          'Google',
          'GitHub',
          'Impersonation',
        ]}
      />
    ),
    media: (
      <div className="relative h-full min-h-[16rem] overflow-hidden border-l border-t border-border bg-surface">
        <ThemedImage
          {...screens.signIn}
          sizes="(min-width: 1024px) 420px, 90vw"
          className="absolute left-[8%] top-[8%] w-[92%] max-w-none"
        />
      </div>
    ),
  },
  {
    id: 'orgs',
    docs: { path: 'organizations', label: 'Organizations docs' },
    icon: <Buildings size={24} />,
    title: 'Organizations',
    body: 'Users create organizations, invite members and switch between them. Every collection is scoped to the active organization, in the app and in the admin.',
    span: 1,
    tint: true,
  },
  {
    id: 'billing',
    docs: { path: 'billing', label: 'Billing docs' },
    icon: <CreditCard size={24} />,
    title: 'Subscriptions',
    body: 'Plans live in config, billed per user or per organization. Seats, trials, the Stripe customer portal and webhooks are already handled.',
    span: 1,
    extra: (
      <pre className="code-block mt-6 whitespace-pre-wrap border border-border bg-surface p-4 text-[0.75rem]">
        <code>
          <span className="tok-p">{'{ '}</span>
          <span className="tok-k">id</span>
          <span className="tok-p">: </span>
          <span className="tok-s">&apos;team&apos;</span>
          <span className="tok-p">, </span>
          <span className="tok-k">seats</span>
          <span className="tok-p">: </span>
          <span className="tok-s">25</span>
          <span className="tok-p">, </span>
          <span className="tok-k">trialDays</span>
          <span className="tok-p">: </span>
          <span className="tok-s">14</span>
          <span className="tok-p">{' }'}</span>
        </code>
      </pre>
    ),
  },
  {
    id: 'admin',
    icon: <ShieldCheck size={24} />,
    title: 'The back office is Payload',
    body: 'Users, organizations, subscriptions, content and support tools live in the Payload admin, with roles and versions. You never build an internal admin.',
    span: 2,
    extra: (
      <Chips items={['Super-admin', 'Tenant switcher', 'Versions', 'Media library']} />
    ),
  },
  {
    id: 'dashboard',
    docs: { path: 'dashboard', label: 'Dashboard docs' },
    icon: <SquaresFour size={24} />,
    title: 'Dashboard and account',
    body: 'A shadcn sidebar layout, account and security settings, sessions, API keys, and onboarding: create an organization, invite people, pick a plan.',
    span: 2,
    media: (
      <div className="relative h-full min-h-[16rem] overflow-hidden border-l border-t border-border bg-surface">
        <ThemedImage
          {...screens.dashboard}
          sizes="(min-width: 1024px) 420px, 90vw"
          className="absolute left-[6%] top-[8%] w-[150%] max-w-none"
        />
      </div>
    ),
  },
  {
    id: 'emails',
    docs: { path: 'emails', label: 'Emails docs' },
    icon: <EnvelopeSimple size={24} />,
    title: 'Transactional emails your team can edit',
    body: 'Every email is declared in code with typed variables and a sender. Subject, preheader and body are then edited in the Payload admin, with a live preview and a test send. Branding stays in one React Email template, so editors change the words and never the markup.',
    span: 2,
    extra: (
      <pre className="code-block mt-6 whitespace-pre-wrap border border-border bg-surface p-4 text-[0.75rem]">
        <code>
          <span className="tok-k">defineEmail</span>
          <span className="tok-p">({'{ '}</span>
          <span className="tok-k">slug</span>
          <span className="tok-p">: </span>
          <span className="tok-s">&apos;invitation&apos;</span>
          <span className="tok-p">, </span>
          <span className="tok-k">to</span>
          <span className="tok-p">: (</span>
          <span className="tok-s">i</span>
          <span className="tok-p">) =&gt; </span>
          <span className="tok-s">i</span>
          <span className="tok-p">.</span>
          <span className="tok-s">email</span>
          <span className="tok-p">{' })'}</span>
        </code>
      </pre>
    ),
  },
  {
    id: 'config',
    docs: { path: 'configuration', label: 'Configuration docs' },
    icon: <SlidersHorizontal size={24} />,
    title: 'Config, legal, SEO',
    body: 'One typed config for name, plans, auth methods and feature flags. Legal pages as a collection, metadata, sitemap and robots included.',
    span: 2,
    extra: (
      <Chips items={['stack.config.ts', 'Legal pages', 'Feature flags', 'Metadata', 'Sitemap']} />
    ),
  },
]

export function Inside() {
  return (
    <section id="inside" className="scroll-mt-header py-section" aria-labelledby="inside-heading">
      <div className="container-content">
        <Reveal>
          <SectionHead
            id="inside-heading"
            eyebrow="What is in it"
            title="Everything a SaaS needs on day one."
            lead={
              <>
                Not a demo app. The pieces every product ships, already connected and written down
                for the agents that extend them, with nothing about anyone&apos;s particular
                business baked in.
              </>
            }
          />
        </Reveal>

        <ul className="list-grid mt-16 grid-cols-1 md:grid-cols-2 lg:grid-cols-4" role="list">
          {CELLS.map((cell, i) => (
            <Reveal
              as="li"
              key={cell.id}
              index={i}
              className={cn(
                'flex min-w-0 flex-col',
                cell.tint ? 'cell-tint' : '',
                cell.span === 2 ? 'lg:col-span-2' : '',
                cell.span === 4 ? 'md:col-span-2 lg:col-span-4' : '',
                cell.media && cell.span >= 2 ? 'lg:grid lg:grid-cols-2' : '',
                cell.media && cell.span === 1 ? 'pb-0' : '',
              )}
            >
              <div
                className={cn(
                  'list-cell flex min-w-0 flex-col',
                  cell.media && cell.span === 1 ? 'pb-0 lg:pb-0' : '',
                )}
              >
                <div className={cell.tint ? 'text-accent' : 'text-fg'}>{cell.icon}</div>
                <h3 className="display-sm mt-7">{cell.title}</h3>
                <p className="mt-4 max-w-[50ch] text-pretty text-[0.9375rem] leading-relaxed text-fg-muted">
                  {cell.body}
                </p>
                {cell.extra}
                {cell.docs ? (
                  <p className="mt-6 text-sm">
                    <ProseLink href={`${brands.stack.docsUrl}/${cell.docs.path}`}>{cell.docs.label}</ProseLink>
                  </p>
                ) : null}
                {cell.media && cell.span === 1 ? cell.media : null}
              </div>
              {cell.media && cell.span >= 2 ? (
                <div className="min-h-[16rem] pl-7 pt-7 lg:pl-0 lg:pt-10">{cell.media}</div>
              ) : null}
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  )
}
