'use client'

import { useConsent } from '@payload-solutions/consent-react'
import { useEffect } from 'react'

import { currentAnalytics, loadAnalytics } from '@/lib/analytics'

/**
 * Loads PostHog when the visitor allows analytics, and stops it when they change their mind.
 *
 * Before a decision the SDK is not even downloaded. PostHog remembers the opt-in itself, and
 * instrumentation-client.ts starts it from that record on later visits, which is how the admin
 * (outside this provider) keeps capturing for someone who has already agreed.
 */
export function PostHogConsent() {
  const { ready, has } = useConsent()
  const allowed = ready && has('analytics')

  useEffect(() => {
    if (!ready) return
    // The choice can change while the SDK is still downloading; only the latest one may act.
    let stale = false
    const posthog = allowed ? loadAnalytics() : currentAnalytics()
    posthog
      ?.then((ph) => {
        if (stale) return
        if (allowed) {
          ph.set_config({ persistence: 'localStorage+cookie' })
          ph.opt_in_capturing()
        } else if (ph.has_opted_in_capturing()) {
          // Revoked: stop capturing and drop the identifiers PostHog stored while it was allowed.
          ph.opt_out_capturing()
          ph.reset()
          ph.set_config({ persistence: 'memory' })
        }
      })
      // Could not load (blocked, offline): analytics simply stays off.
      .catch(() => {})
    return () => {
      stale = true
    }
  }, [ready, allowed])

  return null
}
