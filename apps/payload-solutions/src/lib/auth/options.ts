/**
 * Better Auth server options, derived from stack.config.ts.
 *
 * payload-auth takes these options, gives Better Auth a database adapter backed by Payload's
 * local API, generates the users / sessions / accounts / organizations / subscriptions collections,
 * and makes the Payload admin trust the same session. See src/payload.config.ts.
 *
 * Callbacks that send email resolve Payload lazily (dynamic import) to avoid an import cycle with
 * payload.config.ts.
 */
import { apiKey } from '@better-auth/api-key'
import { passkey } from '@better-auth/passkey'
import { stripe } from '@better-auth/stripe'
import type { BetterAuthPlugin } from 'better-auth'
import { nextCookies } from 'better-auth/next-js'
import { admin, lastLoginMethod, magicLink, organization, twoFactor } from 'better-auth/plugins'
import Stripe from 'stripe'

import type { BetterAuthOptions } from 'payload-auth/better-auth'
import { authorizeSubscriptionReference } from '@/lib/auth/billing-authorization'
import {
  deleteUserEmailCallbacks,
  organizationEmailHooks,
  stripeEmailEvents,
  subscriptionEmailCallbacks,
  trialEmailCallbacks,
  twoFactorEmailOptions,
} from '@/emails/hooks'
import { verifyPassword } from '@/lib/auth/legacy-password'
import { env } from '@/lib/env'
import { MEMBERS, type MemberDoc } from '@/lib/org-collections'
import { toStripePlans } from '@/lib/stack'
import { withStripeEvents, withTrialCallbacks } from '@/scheduler/hooks'
import stack from '@/stack.config'

async function payloadClient() {
  const { getPayloadClient } = await import('@/lib/payload')
  return getPayloadClient()
}

async function mail() {
  const { emails } = await import('@/emails')
  return emails
}

export const ROLES = ['user', 'admin'] as const
export const ADMIN_ROLES = ['admin'] as const

function socialProviders(): NonNullable<BetterAuthOptions['socialProviders']> {
  const providers: NonNullable<BetterAuthOptions['socialProviders']> = {}
  const pairs: Record<(typeof stack.auth.social)[number], [string | undefined, string | undefined]> = {
    google: [env.GOOGLE_CLIENT_ID, env.GOOGLE_CLIENT_SECRET],
    github: [env.GITHUB_CLIENT_ID, env.GITHUB_CLIENT_SECRET],
    microsoft: [env.MICROSOFT_CLIENT_ID, env.MICROSOFT_CLIENT_SECRET],
    apple: [env.APPLE_CLIENT_ID, env.APPLE_CLIENT_SECRET],
    discord: [env.DISCORD_CLIENT_ID, env.DISCORD_CLIENT_SECRET],
  }
  for (const provider of stack.auth.social) {
    const [clientId, clientSecret] = pairs[provider]
    if (!clientId || !clientSecret) {
      throw new Error(
        `stack.config.ts lists "${provider}" under auth.social but ${provider.toUpperCase()}_CLIENT_ID / _CLIENT_SECRET are not set.`,
      )
    }
    ;(providers as Record<string, unknown>)[provider] = { clientId, clientSecret }
  }
  return providers
}

function plugins(): BetterAuthPlugin[] {
  const list: BetterAuthPlugin[] = [
    // Roles, bans and impersonation. payload-auth forwards users.roles / adminRoles to it.
    admin(),
    lastLoginMethod(),
    // Keys created under Settings → API keys authenticate requests sent with an `x-api-key` header
    // as the user who owns the key. Without this, Better Auth only verifies keys through its own
    // endpoint and every key is rejected by Payload's REST and GraphQL API.
    // Better Auth's default limit is 10 requests per key per day, which stops a customer's
    // integration within minutes. Allow 120 per minute per key instead; tune it to your API.
    apiKey({ enableSessionForAPIKeys: true, rateLimit: { enabled: true, timeWindow: 60_000, maxRequests: 120 } }),
  ]

  if (stack.features.twoFactor) {
    // `twoFactorEmailOptions` adds email one-time codes as a second factor when the emails plugin
    // is installed; without it, an authenticator app is the only second factor. See src/emails/hooks.ts.
    list.push(twoFactor({ issuer: stack.name, ...twoFactorEmailOptions }))
  }

  if (stack.features.passkeys) {
    list.push(
      passkey({
        rpName: stack.name,
        rpID: new URL(stack.url).hostname,
        origin: stack.url,
      }),
    )
  }

  if (stack.features.magicLink) {
    list.push(
      magicLink({
        expiresIn: 60 * 5,
        sendMagicLink: async ({ email, url }) => {
          const payload = await payloadClient()
          await (await mail()).magicLink(payload, email, url)
        },
      }),
    )
  }

  if (stack.features.organizations) {
    list.push(
      organization({
        allowUserToCreateOrganization: stack.organizations.allowUserToCreate,
        creatorRole: stack.organizations.creatorRole,
        teams: stack.features.teams ? { enabled: true } : undefined,
        invitationExpiresIn: 60 * 60 * 48,
        cancelPendingInvitationsOnReInvite: true,
        sendInvitationEmail: async (data) => {
          const payload = await payloadClient()
          await (await mail()).organizationInvitation(payload, data.email, {
            url: `${stack.url}/auth/accept-invitation?invitationId=${data.id}`,
            inviterName: data.inviter.user.name,
            inviterEmail: data.inviter.user.email,
            organizationName: data.organization.name,
            role: data.role,
          })
        },
        // Membership notices (joined, role changed, removed). Empty without the emails plugin.
        ...organizationEmailHooks,
      }),
    )
  }

  if (stack.billing.provider === 'stripe') {
    const secretKey = env.STRIPE_SECRET_KEY
    const webhookSecret = env.STRIPE_WEBHOOK_SECRET
    if (secretKey && webhookSecret) {
      const stripeClient = new Stripe(secretKey)
      // Trial notices hang off each plan's freeTrial block. Both wrappers are pass-throughs
      // without their plugin: emails adds the messages, the scheduler moves the reminder earlier
      // and books it in advance. See src/emails/hooks.ts and src/scheduler/hooks.ts.
      const plans = toStripePlans(stack).map((plan) =>
        plan.freeTrial
          ? { ...plan, freeTrial: { ...plan.freeTrial, ...withTrialCallbacks(trialEmailCallbacks) } }
          : plan,
      )
      list.push(
        stripe({
          stripeClient,
          stripeWebhookSecret: webhookSecret,
          createCustomerOnSignUp: stack.billing.attachedTo === 'user',
          // Receipts and failed-payment notices, straight off the webhook. The scheduler wrapper
          // chains its own handler after the email one, so both see every event.
          ...withStripeEvents(stripeEmailEvents),
          subscription: {
            enabled: true,
            plans,
            requireEmailVerification: stack.auth.requireEmailVerification,
            // Only owners and admins of an organization may manage its subscription.
            authorizeReference: authorizeSubscriptionReference,
            // Subscription lifecycle notices (started, plan changed, cancelled, ended).
            ...subscriptionEmailCallbacks,
          },
          organization: stack.billing.attachedTo === 'organization' ? { enabled: true } : undefined,
          // The Stripe plugin extends the `organization` model (stripeCustomerId) without naming its
          // collection, and being the last plugin to describe that model it resets the name
          // payload-auth gave it: every organization query then fails with "Collection organization
          // does not exist" — including creating one — as soon as the Stripe keys are set. Name the
          // collection again. Remove once payload-auth maps it itself.
          ...(stack.billing.attachedTo === 'organization'
            ? { schema: { organization: { modelName: 'organizations' }, subscription: { modelName: 'subscriptions' } } }
            : {}),
        }),
      )
    } else {
      // Builds and previews without Stripe keys still work: the pricing page renders from config and
      // the checkout / billing UI is hidden (see Providers `billingReady`).
      console.warn(
        '[payload-stack] stack.config.ts enables Stripe billing but STRIPE_SECRET_KEY / STRIPE_WEBHOOK_SECRET are not set. Billing is disabled for this run.',
      )
    }
  }

  // Must be last so Set-Cookie from server actions is written. See payload-auth docs.
  list.push(nextCookies())
  return list
}

export const betterAuthOptions: BetterAuthOptions = {
  appName: stack.name,
  baseURL: stack.url,
  secret: env.BETTER_AUTH_SECRET ?? env.PAYLOAD_SECRET,
  trustedOrigins: [stack.url],

  emailAndPassword: {
    enabled: stack.features.emailPassword,
    requireEmailVerification: stack.auth.requireEmailVerification,
    disableSignUp: !stack.auth.allowSignUp,
    // Editors who had a Payload login before the site moved to Better Auth keep their password.
    password: { verify: verifyPassword },
    // Only when passwords exist. Without a sender Better Auth refuses reset requests, so a
    // GitHub-only site cannot be made to email reset links or grow password accounts.
    ...(stack.features.emailPassword
      ? {
          sendResetPassword: async ({ user, url }: { user: { email: string }; url: string }) => {
            const payload = await payloadClient()
            await (await mail()).resetPassword(payload, user.email, url)
          },
          onPasswordReset: async ({ user }: { user: { email: string } }) => {
            const payload = await payloadClient()
            await (await mail()).passwordChanged(payload, user.email)
          },
        }
      : {}),
  },

  emailVerification: {
    sendOnSignUp: stack.auth.requireEmailVerification,
    autoSignInAfterVerification: true,
    sendVerificationEmail: async ({ user, url }) => {
      const payload = await payloadClient()
      await (await mail()).verifyEmail(payload, user.email, url)
    },
  },

  socialProviders: socialProviders(),

  user: {
    changeEmail: {
      enabled: true,
      sendChangeEmailConfirmation: async ({ user, newEmail, url }) => {
        const payload = await payloadClient()
        await (await mail()).changeEmail(payload, user.email, url, newEmail)
      },
    },
    deleteUser: {
      enabled: true,
      sendDeleteAccountVerification: async ({ user, url }) => {
        const payload = await payloadClient()
        await (await mail()).deleteAccount(payload, user.email, url)
      },
      // Final confirmation once the account is gone. Empty without the emails plugin.
      ...deleteUserEmailCallbacks,
    },
  },

  session: {
    cookieCache: { enabled: true, maxAge: 60 * 5 },
  },

  // A new session (every sign-in, and every impersonation) starts without an active organization,
  // so tenantScope() matches nothing: a returning user lands on an empty dashboard until they pick
  // their organization in the switcher. Start the session in the organization they joined last.
  databaseHooks: stack.features.organizations
    ? {
        session: {
          create: {
            before: async (session) => {
              if ((session as { activeOrganizationId?: string | null }).activeOrganizationId) return
              const payload = await payloadClient()
              const { toPayloadId } = await import('@/lib/ids')
              const memberships = await payload.find({
                collection: MEMBERS,
                where: { user: { equals: toPayloadId(payload, session.userId) } },
                sort: '-createdAt',
                depth: 0,
                limit: 1,
                overrideAccess: true,
              })
              const member = memberships.docs[0] as unknown as MemberDoc | undefined
              if (!member) return
              const organization = typeof member.organization === 'object' ? member.organization.id : member.organization
              return { data: { ...session, activeOrganizationId: String(organization) } }
            },
          },
        },
      }
    : undefined,

  plugins: plugins(),
}
