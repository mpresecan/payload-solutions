import type { Metadata, Viewport } from 'next'
import { GeistMono } from 'geist/font/mono'
import { GeistSans } from 'geist/font/sans'
import type { ReactNode } from 'react'

import { Providers } from '@/components/providers'
import { ConsentHead, ConsentRoot } from '@/consent/consent-root'
import { billingReady } from '@/lib/env'
import stack from '@/stack.config'
import './stack.css'

export const metadata: Metadata = {
  metadataBase: new URL(stack.url),
  title: {
    default: `${stack.name}: ${stack.tagline}`,
    template: `%s | ${stack.name}`,
  },
  description: stack.description,
  applicationName: stack.name,
  // Sign-in, onboarding and the dashboard are private or per-user: keep them out of search results.
  robots: { index: false, follow: false },
  openGraph: {
    type: 'website',
    siteName: stack.name,
    title: stack.tagline,
    description: stack.description,
    url: stack.url,
  },
  twitter: {
    card: 'summary_large_image',
    title: stack.tagline,
    description: stack.description,
  },
}

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  themeColor: [
    { media: '(prefers-color-scheme: light)', color: '#ffffff' },
    { media: '(prefers-color-scheme: dark)', color: '#0a0a0a' },
  ],
}

/**
 * Root layout of the account area: /auth/*, /onboarding and /dashboard/*.
 *
 * The site has two root layouts. (frontend) is the marketing site and the docs, on the brand
 * stylesheet and Fumadocs; this one is the Payload Stack shell, on shadcn/ui and Better Auth UI.
 * Keeping them apart means neither stylesheet has to know about the other. Moving between the two
 * is a full page load, which only happens at "Sign in" and "Back to site".
 */
export default function StackLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en" className={`${GeistSans.variable} ${GeistMono.variable}`} suppressHydrationWarning>
      <head>
        {/* Google Consent Mode defaults, before any third-party tag. Nothing without Cookie Consent. */}
        <ConsentHead />
      </head>
      <body className="min-h-dvh font-sans">
        <Providers billingReady={billingReady}>
          <ConsentRoot>{children}</ConsentRoot>
        </Providers>
      </body>
    </html>
  )
}
