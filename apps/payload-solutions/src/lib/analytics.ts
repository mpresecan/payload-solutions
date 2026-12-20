import type { PostHog } from 'posthog-js'

/**
 * Product analytics (PostHog), loaded only for visitors who agreed to it.
 *
 * The SDK used to start opted out on every page. Nothing was captured, but the browser still
 * downloaded it, with the session recorder and the surveys script, from the analytics host
 * before the visitor had chosen. Now the first request to that host follows the choice.
 *
 * Everything goes through this module: a static `import posthog from 'posthog-js'` anywhere in
 * the app puts the SDK back in every page's bundle.
 */
const projectToken = process.env.NEXT_PUBLIC_POSTHOG_PROJECT_TOKEN
const apiHost = process.env.NEXT_PUBLIC_POSTHOG_HOST

let loading: Promise<PostHog> | undefined
let client: PostHog | undefined

/** Whether this visitor agreed on an earlier visit. posthog-js keeps its own record of the opt-in. */
export function hasStoredOptIn(): boolean {
  try {
    return localStorage.getItem(`__ph_opt_in_out_${projectToken}`) === '1'
  } catch {
    return false
  }
}

/** Downloads and starts the SDK, once. Call it only for a visitor who has agreed. */
export function loadAnalytics(): Promise<PostHog> | undefined {
  if (!projectToken || !apiHost) return undefined

  loading ??= import('posthog-js').then(({ default: posthog }) => {
    posthog.init(projectToken, {
      // NEXT_PUBLIC_POSTHOG_HOST is PostHog's managed reverse proxy (https://t.payload.solutions,
      // run on Cloudflare — disclosed in the privacy policy). Behind a proxy, ui_host keeps links
      // the SDK builds (toolbar, recordings) pointing at the PostHog app itself.
      api_host: apiHost,
      ui_host: 'https://eu.posthog.com',
      defaults: '2026-01-30',
      capture_exceptions: true,
      debug: process.env.NODE_ENV === 'development',
      // Capture is switched on by PostHogConsent (src/components/consent/posthog-consent.tsx).
      opt_out_capturing_by_default: true,
      // A visitor who agreed on an earlier visit has to start on real persistence. Starting in
      // memory and switching later makes PostHog save the fresh in-memory identity over the
      // stored one, so every page load counted as a new visitor.
      persistence: hasStoredOptIn() ? 'localStorage+cookie' : 'memory',
    })
    client = posthog
    return posthog
  })
  // Blocked by an extension or offline: analytics stays off and the page carries on.
  loading.catch(() => {
    loading = undefined
  })
  return loading
}

/** The SDK if this visit has started it, without starting it. */
export const currentAnalytics = (): Promise<PostHog> | undefined => loading

/** Records an event. Does nothing for visitors who have not agreed. */
export function capture(event: string, properties?: Record<string, unknown>): void {
  client?.capture(event, properties)
}

export function captureException(error: unknown): void {
  client?.captureException(error)
}
