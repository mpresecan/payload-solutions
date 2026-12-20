/** Set by src/proxy.ts on account-area requests: the path and query the visitor asked for. */
export const PATHNAME_HEADER = 'x-pathname'

/**
 * Every route the app links to, in one place. Change a URL here and the sidebar, redirects,
 * emails and Better Auth UI base paths follow.
 */
export const paths = {
  home: '/',
  /** The Pro page is where plans are presented; emails link to it as the pricing page. */
  pricing: '/pro',
  pro: '/pro',
  /** Where a terminal sends the browser to be approved (create-payload-stack's Pro step). */
  proConnect: '/pro/connect',
  docs: '/docs',
  legal: (slug: string) => `/legal/${slug}`,

  auth: {
    base: '/auth',
    signIn: '/auth/sign-in',
    signUp: '/auth/sign-up',
    signOut: '/auth/sign-out',
    forgotPassword: '/auth/forgot-password',
    acceptInvitation: '/auth/accept-invitation',
  },

  onboarding: '/onboarding',

  dashboard: {
    home: '/dashboard',
    settings: '/dashboard/settings',
    account: '/dashboard/settings/account',
    security: '/dashboard/settings/security',
    organizations: '/dashboard/settings/organizations',
    billing: '/dashboard/settings/billing',
    organization: '/dashboard/organization',
    organizationSettings: '/dashboard/organization/settings',
    organizationPeople: '/dashboard/organization/people',
    organizationBilling: '/dashboard/organization/billing',
    admin: '/dashboard/admin',
    license: '/dashboard/license',
  },

  /** Payload's admin panel: the back office. */
  payloadAdmin: '/admin',
} as const
