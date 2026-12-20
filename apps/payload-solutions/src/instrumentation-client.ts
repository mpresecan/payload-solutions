import { hasStoredOptIn, loadAnalytics } from '@/lib/analytics'

/**
 * Browser startup hook. Runs before the app hydrates.
 *
 * The error-monitoring SDK is not imported statically, so without NEXT_PUBLIC_SENTRY_DSN it is
 * never downloaded: the provider arrives in its own chunk, requested only when a DSN is configured.
 *
 * Error monitoring here carries no personal data and sets no cookies while
 * `observability.sendPII` is false, which is why it is not gated behind the consent banner. Turn
 * sendPII on and that changes — say so in your privacy policy and gate it accordingly.
 */
export async function register(): Promise<void> {
  const dsn = process.env.NEXT_PUBLIC_SENTRY_DSN
  if (!dsn) return

  const [{ setObservabilityAdapter }, { createSentryAdapter }, Sentry] = await Promise.all([
    import('@/lib/observability/registry'),
    import('@/lib/observability/adapters/sentry'),
    import('@sentry/nextjs'),
  ])

  const { default: stack } = await import('@/stack.config')

  Sentry.init({
    dsn,
    environment: stack.observability.environment ?? process.env.NODE_ENV,
    tracesSampleRate: stack.observability.tracesSampleRate,
    sendDefaultPii: stack.observability.sendPII,
  })

  setObservabilityAdapter(createSentryAdapter(Sentry))
}

void register()

/**
 * Product analytics (PostHog). Unlike error monitoring above, this sets cookies and identifies
 * visitors, so it starts here only for someone who agreed on an earlier visit. Everyone else
 * gets it from PostHogConsent, when they agree.
 */
const projectToken = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN
const apiHost = process.env.NEXT_PUBLIC_POSTHOG_HOST

if (!projectToken || !apiHost) {
  if (process.env.NODE_ENV === 'development') {
    const missingVariable = projectToken ? 'NEXT_PUBLIC_POSTHOG_HOST' : 'NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN'

    throw new Error(
      `${missingVariable} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missingVariable} is configured`,
    )
  }
} else if (hasStoredOptIn()) {
  void loadAnalytics()
}
