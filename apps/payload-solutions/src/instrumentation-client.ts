import posthog from 'posthog-js'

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
 * visitors, so it starts opted out and is switched on by the consent banner.
 */
const projectToken = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN
const apiHost = process.env.NEXT_PUBLIC_POSTHOG_HOST

if (!projectToken || !apiHost) {
  if (process.env.NODE_ENV === 'development') {
    const missingVariable = projectToken
      ? 'NEXT_PUBLIC_POSTHOG_HOST'
      : 'NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN'

    throw new Error(
      `${missingVariable} variable required by PostHog is missing or un-configured, this causes events to be silently missed. This error stops appearing once ${missingVariable} is configured`,
    )
  }
} else {
  // A visitor who agreed on an earlier visit has to start on real persistence. Starting in memory
  // and switching later makes PostHog save the fresh in-memory identity over the stored one, so
  // every page load counted as a new visitor. The key and value are posthog-js's own opt-in record.
  let optedIn = false
  try {
    optedIn = localStorage.getItem(`__ph_opt_in_out_${projectToken}`) === '1'
  } catch {}

  // Nothing is captured or stored until the visitor grants the analytics category; the
  // opt-in itself is driven by PostHogConsent (src/components/consent/posthog-consent.tsx).
  posthog.init(projectToken, {
    // NEXT_PUBLIC_POSTHOG_HOST is PostHog's managed reverse proxy (https://t.payload.solutions,
    // run on Cloudflare — disclosed in the privacy policy). Behind a proxy, ui_host keeps links
    // the SDK builds (toolbar, recordings) pointing at the PostHog app itself.
    api_host: apiHost,
    ui_host: 'https://eu.posthog.com',
    defaults: '2026-01-30',
    capture_exceptions: true,
    debug: process.env.NODE_ENV === 'development',
    opt_out_capturing_by_default: true,
    persistence: optedIn ? 'localStorage+cookie' : 'memory',
  })
}
