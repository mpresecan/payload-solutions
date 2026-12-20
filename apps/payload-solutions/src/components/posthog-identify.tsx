'use client'

import { useAuth } from '@payloadcms/ui'
import { useEffect, useRef, type ReactNode } from 'react'

import { currentAnalytics } from '@/lib/analytics'

type AdminUser = {
  email: string
  id: number
  name?: string | null
}

/**
 * Admin only (payload.config.ts, admin.components.providers): ties analytics to the signed-in
 * editor, for an editor who agreed to analytics on the site.
 */
export function PostHogIdentify({ children }: { children?: ReactNode }) {
  const { user } = useAuth<AdminUser>()
  const identifiedUserId = useRef<string | null>(null)

  useEffect(() => {
    let stale = false
    currentAnalytics()
      ?.then((posthog) => {
        if (stale) return

        const userId = user ? String(user.id) : null
        if (identifiedUserId.current === userId) return

        if (identifiedUserId.current) posthog.reset()
        if (user && userId) posthog.identify(userId, { email: user.email, name: user.name ?? undefined })
        identifiedUserId.current = userId
      })
      .catch(() => {})
    return () => {
      stale = true
    }
  }, [user])

  return children
}
