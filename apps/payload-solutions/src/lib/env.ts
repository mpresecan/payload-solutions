/**
 * Server-side environment validation. Import `env` instead of touching process.env so a missing
 * variable fails loudly at boot with the variable's name, not deep inside a request.
 *
 * Only import this from server code (payload.config.ts, route handlers, server components).
 */
import { z } from 'zod'

const optionalString = z.string().min(1).optional()

const schema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),

  DATABASE_URL: z.string().min(1, 'DATABASE_URL is required'),
  PAYLOAD_SECRET: z.string().min(1, 'PAYLOAD_SECRET is required'),
  /** Falls back to PAYLOAD_SECRET when unset. */
  BETTER_AUTH_SECRET: optionalString,

  /** Public origin of the site, no trailing slash. The name predates the Stack conversion; kept so deployments need no change. */
  NEXT_PUBLIC_SITE_URL: z.string().url().default('http://localhost:3200'),

  // Email (Resend). Without RESEND_API_KEY, Payload logs emails to the console in development.
  RESEND_API_KEY: optionalString,
  EMAIL_FROM: z.string().default('hello@payload.solutions'),
  EMAIL_FROM_NAME: optionalString,

  // Billing (Stripe). Required only when stack.config.ts enables billing.
  STRIPE_SECRET_KEY: optionalString,
  STRIPE_WEBHOOK_SECRET: optionalString,

  // Social sign-in. Required only for providers listed in stack.config.ts.
  GOOGLE_CLIENT_ID: optionalString,
  GOOGLE_CLIENT_SECRET: optionalString,
  GITHUB_CLIENT_ID: optionalString,
  GITHUB_CLIENT_SECRET: optionalString,
  MICROSOFT_CLIENT_ID: optionalString,
  MICROSOFT_CLIENT_SECRET: optionalString,
  APPLE_CLIENT_ID: optionalString,
  APPLE_CLIENT_SECRET: optionalString,
  DISCORD_CLIENT_ID: optionalString,
  DISCORD_CLIENT_SECRET: optionalString,

  // Error monitoring. Without SENTRY_DSN nothing is initialised and no SDK is downloaded by the
  // browser: the app reports to the console in development and to nothing in production.
  // A self-hosted Sentry or a GlitchTip DSN works here unchanged.
  SENTRY_DSN: optionalString,
  NEXT_PUBLIC_SENTRY_DSN: optionalString,
  /** Overrides observability.environment from stack.config.ts (set this per deployment). */
  SENTRY_ENVIRONMENT: optionalString,
  /** Release identifier, normally the git sha. CI sets this so stack traces map to source. */
  SENTRY_RELEASE: optionalString,
  // Build-time only: uploading source maps and wrapping the build (see next.config.ts).
  SENTRY_ORG: optionalString,
  SENTRY_PROJECT: optionalString,
  SENTRY_AUTH_TOKEN: optionalString,

  // Payload Stack Pro downloads. The site fetches the private repository's tarball with this
  // token (read-only, contents) and streams it to licensed CLIs. Without it downloads answer 503.
  PRO_REPO_TOKEN: optionalString,
  /**
   * The free (alpha and beta) licences, as one switch:
   *   open    anyone signed in can claim one, and they work (the default)
   *   closed  no new free licences; the ones already claimed keep working
   *   ended   free licences stop working: no downloads, no terminal sign-in
   * A single licence is revoked or given an end date in the admin panel instead.
   */
  PRO_FREE_LICENCES: z.enum(['open', 'closed', 'ended']).default('open'),
  PRO_REPO: z.string().default('mpresecan/payload-stack-pro'),
  PRO_REPO_REF: z.string().default('main'),
  /** Overrides where the tarball comes from (a mirror, or a local server in development). */
  PRO_TARBALL_URL: optionalString,

  // Inbox for contact-form and Pro waitlist notices. Defaults to hello@payload.solutions.
  CONTACT_NOTIFY_EMAIL: optionalString,

  // Scheduled actions. CRON_SECRET is the shared secret an external clock sends to run the job
  // queue (`Authorization: Bearer <secret>` on /api/payload-jobs/run); without it that endpoint
  // stays open only to signed-in admins. RUN_JOBS_IN_PROCESS=true runs the queue inside this
  // process instead, on a long-lived server only — never on Vercel or another serverless host,
  // where nothing runs between requests.
  CRON_SECRET: optionalString,
  RUN_JOBS_IN_PROCESS: optionalString,

  // Media storage. Only the adapter wired into payload.config.ts reads its variables; without them
  // uploads stay on local disk (./media).
  BLOB_READ_WRITE_TOKEN: optionalString,
  S3_BUCKET: optionalString,
  S3_REGION: optionalString,
  S3_ACCESS_KEY_ID: optionalString,
  S3_SECRET_ACCESS_KEY: optionalString,
  S3_ENDPOINT: optionalString,
  R2_BUCKET: optionalString,
  R2_ENDPOINT: optionalString,
  R2_ACCESS_KEY_ID: optionalString,
  R2_SECRET_ACCESS_KEY: optionalString,
  R2_PUBLIC_URL: optionalString,
  AZURE_STORAGE_CONNECTION_STRING: optionalString,
  AZURE_STORAGE_CONTAINER_NAME: optionalString,
  AZURE_STORAGE_ACCOUNT_BASEURL: optionalString,
  AZURE_STORAGE_ALLOW_CONTAINER_CREATE: optionalString,
  GCS_BUCKET: optionalString,
  GCS_PROJECT_ID: optionalString,
  GCS_SERVICE_ACCOUNT_KEY: optionalString,
  UPLOADTHING_TOKEN: optionalString,
})

/**
 * `next build` imports server modules to collect page data, but secrets usually exist only at runtime
 * (Docker, CI, Railway and most hosts). During the build the two required values fall back to
 * placeholders the build never connects with; the running server still validates the real ones.
 */
const BUILD_PLACEHOLDERS = { DATABASE_URL: 'postgres://build-placeholder', PAYLOAD_SECRET: 'build-placeholder' }

function load() {
  const isBuild = process.env.NEXT_PHASE === 'phase-production-build'
  const parsed = schema.safeParse(isBuild ? { ...BUILD_PLACEHOLDERS, ...withoutEmpty(process.env) } : process.env)
  if (!parsed.success) {
    const issues = parsed.error.issues.map((i) => `  - ${i.path.join('.')}: ${i.message}`).join('\n')
    throw new Error(`Invalid environment variables:\n${issues}`)
  }
  return parsed.data
}

function withoutEmpty(source: NodeJS.ProcessEnv) {
  return Object.fromEntries(Object.entries(source).filter(([, value]) => value !== undefined && value !== ''))
}

export const env = load()

/** True while `next build` runs without a database (Docker, CI): skip build-time queries. */
export const buildWithoutDatabase = process.env.NEXT_PHASE === 'phase-production-build' && !process.env.DATABASE_URL

export type Env = z.output<typeof schema>

export function requireEnv<K extends keyof Env>(key: K, why: string): NonNullable<Env[K]> {
  const value = env[key]
  if (value === undefined || value === null || value === '') {
    throw new Error(`${String(key)} is required ${why}`)
  }
  return value as NonNullable<Env[K]>
}

/**
 * Stripe billing is only wired up when both keys are present. stack.config.ts may enable billing
 * without them (builds, previews, a fresh clone): the plugin is then skipped on the server and the
 * client, and the billing pages explain what is missing instead of rendering the checkout UI.
 */
export const billingReady = Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_WEBHOOK_SECRET)

/**
 * Error monitoring is wired up only when a DSN is present. stack.config.ts sets the policy
 * (sampling, PII); this decides whether anything is sent at all, so a fresh clone, a preview build
 * and CI stay silent without any config edits.
 */
export const sentryReady = Boolean(env.SENTRY_DSN)

/** Source map upload and the build-time wrapper need the project coordinates as well as the DSN. */
export const sentryBuildReady = Boolean(env.SENTRY_ORG && env.SENTRY_PROJECT && env.SENTRY_AUTH_TOKEN)

/**
 * Run the job queue inside this process. Opt-in, because it is wrong on every serverless host:
 * there each request is its own short-lived process, so an in-process cron either never fires or
 * fires in a lambda that is about to be frozen. Point an external clock at
 * /api/payload-jobs/run there instead (see src/scheduler/jobs.ts).
 */
export const runJobsInProcess = env.RUN_JOBS_IN_PROCESS === 'true' || env.RUN_JOBS_IN_PROCESS === '1'
