import { defineStack } from '@/lib/stack'

/**
 * Your whole product, described in one file.
 *
 * Pricing page, checkout, entitlements, sign-in screens, navigation, legal pages and emails all
 * read from here. Secrets never go in this file: they stay in .env and are read in src/lib/env.ts.
 * Stripe price ids are public identifiers, so they may come from NEXT_PUBLIC_* variables.
 *
 * The object is typed (StackInput in src/lib/stack.ts): your editor suggests every key and value,
 * pnpm typecheck fails on typos or unknown keys, and the schema rejects them again at boot.
 */
export default defineStack({
  name: 'Payload Solutions',
  tagline: 'Plugins, products and services for teams building on Payload CMS.',
  description:
    'Your Payload Solutions account: organizations, team members, licences and billing for Payload Stack Pro and the rest of the catalogue.',
  // The marketing site, the docs, the dashboard and the admin are one deployment on one origin.
  url: process.env.NEXT_PUBLIC_SITE_URL ?? 'http://localhost:3200',
  support: { email: 'hello@payload.solutions' },

  // GitHub is the only way in. Pro is delivered through GitHub (repository access), so the GitHub
  // identity is the customer identity: no passwords, magic links or passkeys to support.
  // Needs GITHUB_CLIENT_ID and GITHUB_CLIENT_SECRET; the app refuses to start without them.
  auth: {
    methods: [],
    social: ['github'],
    twoFactor: false,
    requireEmailVerification: false,
    allowSignUp: true,
  },

  // One account per person. The organization tables from the first Stack migration stay in the
  // database, unused; drop them in a later migration once nothing can depend on them.
  organizations: {
    enabled: false,
  },

  // Payload Stack Pro is bought by a person, on their own account.
  // The checkout and billing screens stay hidden until STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET
  // are set (src/lib/env.ts `billingReady`), so the plan below is not shown to anyone yet.
  // TODO(pricing): set the real price id, amount and interval before adding the Stripe keys.
  billing: {
    provider: 'stripe',
    attachedTo: 'user',
    plans: [
      {
        id: 'pro',
        name: 'Payload Stack Pro',
        description: 'Every Pro vertical, with updates.',
        prices: [
          {
            id: process.env.NEXT_PUBLIC_STRIPE_PRICE_PRO ?? 'price_pro',
            amount: 0,
            currency: 'eur',
            interval: 'year',
          },
        ],
        features: ['Every Pro vertical', 'Updates while the licence is active', 'Access through your GitHub account'],
        highlighted: true,
      },
    ],
  },

  observability: {
    tracesSampleRate: 0.1,
    sendPII: false,
  },

  legal: {
    company: 'Payload Solutions',
    jurisdiction: 'Croatia',
    legalName: 'Fortbit d.o.o.',
    address: 'Gradiščak 31A, 40313, Gradiščak, Croatia',
    email: 'hello@payload.solutions',
    jurisdictions: ['EEA'],
  },

  // The site header has its own navigation (src/components/site-header.tsx); nothing reads this yet.
  nav: [
    { label: 'Stack Pro', href: '/pro' },
    { label: 'Docs', href: '/docs' },
  ],

  social: {
    github: 'https://github.com/mpresecan/payload-solutions',
    twitter: 'https://x.com/PayloadStack',
  },
})
