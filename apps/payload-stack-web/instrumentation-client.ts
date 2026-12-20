import { hasStoredOptIn, loadAnalytics } from '@/lib/analytics'

/**
 * Product analytics (PostHog) starts here only for someone who agreed on an earlier visit.
 * Everyone else gets it from PostHogConsent, when they agree.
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
