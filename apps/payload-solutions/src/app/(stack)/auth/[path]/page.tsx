import type { Metadata } from 'next'
import Link from 'next/link'
import { notFound } from 'next/navigation'
import { Suspense } from 'react'

import { AuthAside } from '@/components/auth-aside'
import { Auth } from '@/components/auth/auth'
import { GitHubSignIn } from '@/components/github-sign-in'
import { StackLogo } from '@/components/stack-logo'
import stack from '@/stack.config'

/**
 * All authentication screens: /auth/sign-in, /auth/sign-up, /auth/forgot-password,
 * /auth/reset-password, /auth/verify-email, /auth/magic-link, /auth/accept-invitation, ...
 * The <Auth> router resolves the view from the path segment.
 */

/**
 * Only the views this project's auth configuration provides. A view whose plugin is off (magic
 * link without `'magic-link'` in `auth.methods`, two-factor, invitations without organizations)
 * has no component to render, so prerendering it would throw "Unknown view" and fail the build.
 */
const KNOWN = new Set([
  'sign-in',
  'sign-up',
  'sign-out',
  'forgot-password',
  'reset-password',
  'reset-link-sent',
  'verify-email',
  'callback',
  'error',
  'redirect',
  ...(stack.features.magicLink ? ['magic-link', 'magic-link-sent'] : []),
  ...(stack.features.twoFactor ? ['two-factor'] : []),
  ...(stack.features.organizations ? ['accept-invitation'] : []),
])

type Params = { params: Promise<{ path: string }> }

export function generateStaticParams() {
  return [...KNOWN].map((path) => ({ path }))
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { path } = await params
  const title = path
    .split('-')
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(' ')
  return { title }
}

/** The screens a visitor chooses to open. The rest (callback, sign-out, error) are in passing. */
const WITH_ASIDE = new Set(['sign-in', 'sign-up'])

export default async function AuthPage({ params }: Params) {
  const { path } = await params
  if (!KNOWN.has(path)) notFound()

  if (!WITH_ASIDE.has(path)) {
    return (
      <main className="flex min-h-dvh flex-col items-center justify-center gap-8 p-4">
        <StackLogo />
        <Auth path={path} className="w-full max-w-sm" />
      </main>
    )
  }

  const githubOnly = !stack.features.emailPassword && stack.auth.social.length === 1 && stack.auth.social[0] === 'github'

  return (
    <main className="grid min-h-dvh lg:grid-cols-2">
      <section className="flex flex-col p-6 sm:p-10">
        <header className="flex items-center justify-between">
          <StackLogo />
          <Link href="/" className="text-sm text-muted-foreground transition-colors hover:text-foreground">
            Back to site
          </Link>
        </header>

        <div className="mx-auto flex w-full max-w-sm flex-1 flex-col justify-center gap-6 py-12">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">
              {githubOnly ? `Sign in to ${stack.name}` : path === 'sign-up' ? 'Create your account' : 'Welcome back'}
            </h1>
            <p className="mt-2 text-sm leading-relaxed text-muted-foreground">
              {githubOnly
                ? 'Your GitHub account is your account here. There is nothing to register and no password to set.'
                : path === 'sign-up'
                  ? `Set up your ${stack.name} account.`
                  : `Sign in to your ${stack.name} account.`}
            </p>
          </div>
          {githubOnly ? (
            // Suspense: the button reads ?redirectTo, and this page is prerendered.
            <Suspense fallback={<div className="h-14 rounded-xl bg-muted" />}>
              <GitHubSignIn signUp={path === 'sign-up'} />
            </Suspense>
          ) : (
            <Auth path={path} className="w-full" />
          )}
          {githubOnly && (
            <p className="border-t pt-5 text-xs leading-relaxed text-muted-foreground">
              We read your name, email address and avatar from GitHub. We do not ask for access to your repositories.
            </p>
          )}
        </div>

        <footer className="flex flex-wrap items-center justify-center gap-x-5 gap-y-1 text-xs text-muted-foreground">
          <Link href="/legal/terms" className="hover:text-foreground">Terms</Link>
          <Link href="/legal/privacy" className="hover:text-foreground">Privacy</Link>
          <a href={`mailto:${stack.support.email}`} className="hover:text-foreground">{stack.support.email}</a>
        </footer>
      </section>

      <AuthAside />
    </main>
  )
}
