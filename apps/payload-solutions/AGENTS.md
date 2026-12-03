<!-- BEGIN:nextjs-agent-rules -->

# This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Legal pages (Cookie Consent)

Legal pages, cookie categories, trackers and the processor register live in Payload, not in this
repo. Before changing anything legal-adjacent:

- Run `npx payload-consent scan` and treat its findings as settled fact — it proves them.
- Use the `payload-consent` MCP server for anything that needs judgement, and read its skill first.
- Never invent a legal fact (controller identity, legal basis, retention period, DPO). Ask.
- Drafts are proposed to `.consent/proposals` and applied as draft versions only, never published.

## Accounts: this site is a Payload Stack instance

Since 2026-12 payload.solutions runs the Payload Stack account layer on top of the marketing site:
Better Auth (via `payload-auth`) with GitHub as the only sign-in method, Stripe billing per
account, transactional emails and the action scheduler. Organizations are switched off. `src/stack.config.ts` is the one file that describes it; `src/lib/env.ts`
validates the environment. The modules are the template's (`templates/payload-stack`), kept in the
same places so fixes can be carried across in either direction.

- **Two root layouts.** `src/app/(frontend)` is the marketing site and the docs (brand tokens,
  Fumadocs, `globals.css`). `src/app/(stack)` is sign-in, onboarding and the dashboard (shadcn/ui,
  Better Auth UI, `stack.css`). Neither stylesheet knows about the other; do not import across.
  shadcn components live in `src/components/ui`; the site's own button is `src/components/site-button.tsx`.
- **"Signed in" is not "works here".** Anyone can sign up. Every write to site content, and every
  read of what visitors send (contact submissions, the Pro waitlist, consent records, the email
  log), must use `adminOnly` from `src/access`. Never use `authenticated` for site content. A new
  plugin's default access is usually "any signed-in user": pass it `adminOnly` explicitly and check
  its custom endpoints (see `src/emails/guard.ts`).
- **GitHub only, no organizations.** `auth.methods` is empty and `auth.social` is `['github']`;
  `GITHUB_CLIENT_ID` / `GITHUB_CLIENT_SECRET` are required at boot. A GitHub account is linked to
  an existing user only when GitHub reports the address as verified; do not add `github` to
  `trustedProviders`, which would let an unverified address take over an account. The
  organization, passkey and two-factor tables are still in the database, unused (see the
  `github_only` migration).
- **Nothing is tenant-scoped yet.** `TENANT_SCOPED_COLLECTIONS` in `src/tenancy/cleanup.ts` is
  empty on purpose; site media is not a customer's. Pro licences will be the first entry.
- **Create migrations with the Stripe keys set.** Without `STRIPE_SECRET_KEY` and
  `STRIPE_WEBHOOK_SECRET` the Stripe plugin is not registered, so the `subscriptions` collection
  and the `stripeCustomerId` columns drop out of the schema and `payload migrate:create` would
  generate a migration that deletes them. Any placeholder values will do for generating.
  For the same reason, `pnpm dev` (schema push) against a migrated database without the keys will
  offer to drop those tables: decline, or set placeholder keys.
- **Deploys migrate.** Vercel runs `turbo run ci`, which is `payload migrate && next build`.
- **Billing is hidden until the keys exist.** `billingReady` (src/lib/env.ts) gates the sidebar
  links, the overview card and the post-onboarding redirect. The plan in `stack.config.ts` is a
  placeholder (amount 0) until pricing is decided.
- **Editors' old passwords** are still stored (`src/lib/auth/legacy-password.ts`, the
  `stack_accounts` migration) but password sign-in is off; editors sign in with the GitHub account
  whose verified primary email matches their user.
