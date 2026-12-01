import { consentPlugin } from '@payload-solutions/plugin-consent'
import type { Plugin } from 'payload'

import { adminOnly } from '@/access'
import stack from '@/stack.config'

/**
 * Cookie Consent: cookie categories, trackers, consent records, a processor register, the legal
 * pages and the `/api/consent/*` endpoints that drive the banner.
 *
 * Everything a visitor sees is editable in the admin under **Privacy**; everything here is the part
 * that has to agree with the rest of the application, so it is derived from stack.config.ts rather
 * than typed twice.
 *
 * The seeded documents are a starting point, not a policy. `npx payload-consent scan` reports every
 * placeholder still in them: https://payload.solutions/docs/plugins/payload-consent/audit
 */
export const consentPlugins: Plugin[] = [
  consentPlugin({
    // Records are attached to the signed-in user where there is one, so a person asking "what did I
    // agree to, and when" can be answered. Anonymous visitors get a random consent id and no IP.
    recording: { mode: 'linked' },
    // Reading consent records and editing what the banner says are both administrator jobs: a
    // tracker's inline snippet executes on your site, so write access here is deploy access.
    access: { manage: adminOnly },
    seed: {
      company: {
        name: stack.name,
        legalName: stack.legal.legalName ?? stack.legal.company,
        address: stack.legal.address ?? '[REGISTERED ADDRESS]',
        email: stack.legal.email ?? stack.support.email,
        url: 'https://fortbit.hr',
        jurisdictions: stack.legal.jurisdictions ?? [stack.legal.jurisdiction],
        governingLaw: stack.legal.jurisdiction,
      },
      // PostHog is initialised in src/instrumentation-client.ts, so it is an `sdk` tracker:
      // declared here for the banner and the cookie policy, gated in code by PostHogConsent.
      trackers: [
        {
          key: 'posthog-eu',
          vars: { projectKey: process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN ?? '' },
        },
      ],
      // Created unverified: confirm each entity and DPA under Privacy → Processors. The seed only
      // fills empty collections, so on a database that already has processors (production) the
      // ones added with the account area — Stripe, and Sentry if a DSN is set — are added by hand.
      processors: ['vercel', 'resend', 'posthog-eu', ...(stack.billing.provider === 'stripe' ? (['stripe'] as const) : [])],
    },
  }),
]
