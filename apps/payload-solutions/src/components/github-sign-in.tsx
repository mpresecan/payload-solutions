'use client'

import { useAuth, useFetchOptions, useSignInSocial } from '@better-auth-ui/react'
import { ArrowRightIcon, LockIcon } from 'lucide-react'
import { useSearchParams } from 'next/navigation'

import { Spinner } from '@/components/ui/spinner'

/**
 * The whole sign-in when GitHub is the only way in: one large button instead of Better Auth UI's
 * card, which is built for a list of methods and looks empty with one.
 *
 * It starts the same flow as the card's provider button (same client, same redirect), so nothing
 * about the session changes; only the presentation does.
 */
export function GitHubSignIn({ signUp = false }: { signUp?: boolean }) {
  const { authClient, baseURL, redirectTo } = useAuth()
  // Come back to the page that asked for sign-in (?redirectTo=/pro/connect?code=…). Only paths on
  // this site: anything else falls back to the default.
  const requested = useSearchParams().get('redirectTo')
  const target = requested && /^\/(?!\/)/.test(requested) ? requested : redirectTo
  const { fetchOptions, resetFetchOptions } = useFetchOptions()
  const { mutate, isPending } = useSignInSocial(authClient, { onError: resetFetchOptions })

  return (
    <div className="space-y-4">
      <button
        type="button"
        disabled={isPending}
        onClick={() => mutate({ provider: 'github', callbackURL: `${baseURL}${target}`, requestSignUp: signUp, fetchOptions })}
        className="group relative flex h-14 w-full items-center gap-3 rounded-xl bg-foreground pr-4 pl-3 text-background shadow-[0_1px_0_0_rgba(255,255,255,0.25)_inset,0_10px_30px_-10px_rgba(255,255,255,0.25)] transition-all outline-none hover:-translate-y-px hover:shadow-[0_1px_0_0_rgba(255,255,255,0.25)_inset,0_14px_36px_-10px_rgba(255,255,255,0.35)] focus-visible:ring-3 focus-visible:ring-ring/60 active:translate-y-0 disabled:pointer-events-none disabled:opacity-70"
      >
        <span className="flex size-9 items-center justify-center rounded-lg bg-background/10">
          {isPending ? <Spinner className="size-5" /> : <GitHubMark className="size-5" />}
        </span>
        <span className="flex-1 text-left">
          <span className="block text-[0.95rem] leading-tight font-semibold">Continue with GitHub</span>
          <span className="block text-xs leading-tight opacity-60">
            {isPending ? 'Opening github.com…' : signUp ? 'Creates your account in one step' : 'Sign in or create your account'}
          </span>
        </span>
        <ArrowRightIcon className="size-4 opacity-50 transition-transform group-hover:translate-x-0.5 group-hover:opacity-100" />
      </button>

      <p className="flex items-center justify-center gap-1.5 text-xs text-muted-foreground">
        <LockIcon className="size-3" />
        You authorise on github.com. We never see your password.
      </p>
    </div>
  )
}

function GitHubMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="currentColor" aria-hidden className={className}>
      <path d="M12 .5C5.65.5.5 5.65.5 12a11.5 11.5 0 0 0 7.86 10.92c.58.1.79-.25.79-.56v-2c-3.2.7-3.88-1.36-3.88-1.36-.52-1.33-1.28-1.69-1.28-1.69-1.05-.71.08-.7.08-.7 1.16.08 1.77 1.19 1.77 1.19 1.03 1.76 2.7 1.25 3.36.96.1-.75.4-1.26.73-1.55-2.55-.29-5.24-1.28-5.24-5.69 0-1.26.45-2.29 1.19-3.09-.12-.29-.52-1.46.11-3.05 0 0 .97-.31 3.17 1.18a11 11 0 0 1 5.78 0c2.2-1.49 3.17-1.18 3.17-1.18.63 1.59.23 2.76.11 3.05.74.8 1.19 1.83 1.19 3.09 0 4.42-2.69 5.39-5.25 5.68.41.36.78 1.06.78 2.14v3.17c0 .31.21.67.8.56A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5Z" />
    </svg>
  )
}
