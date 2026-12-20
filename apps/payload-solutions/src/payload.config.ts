// database-adapter-import
import { postgresAdapter } from '@payloadcms/db-postgres'
import { resendAdapter } from '@payloadcms/email-resend'
import { multiTenantPlugin } from '@payloadcms/plugin-multi-tenant'
import { sentryPlugin } from '@payloadcms/plugin-sentry'
import { lexicalEditor } from '@payloadcms/richtext-lexical'
import * as Sentry from '@sentry/nextjs'
// emails-plugin-import
import { emailsPlugin } from '@payload-solutions/plugin-emails'
import { emailDefinitions } from '@/emails/definitions'
import { adminOnlyEmailEndpoints, emailAccess } from '@/emails/guard'
import { StackEmailTemplate } from '@/emails/template'
import { globalVariableManifest, globalVariables } from '@/emails/variables'
// storage-adapter-import
import { s3Storage } from '@payloadcms/storage-s3'
import path from 'path'
import { buildConfig, type Field, type Plugin } from 'payload'
import { betterAuthPlugin, type PayloadAuthOptions } from 'payload-auth/better-auth'
import sharp from 'sharp'
import { fileURLToPath } from 'url'

import { isAdmin } from '@/access'
import {
  CaseStudies,
  ContactSubmissions,
  Media,
  Organizations,
  Plugins,
  ProCliRequests,
  ProLicenses,
  ProWaitlist,
  Products,
  RoadmapItems,
  Users,
} from '@/collections'
import { legalCollections } from '@/consent/collections'
import { consentPlugins } from '@/consent/plugin'
import { seedLegal } from '@/consent/seed'
import { seed } from '@/seed'
import { ADMIN_ROLES, ROLES, betterAuthOptions } from '@/lib/auth/options'
import {
  silenceKnownPayloadAuthWarnings,
  withHiddenAccountSecrets,
  withStringApiKeyReferences,
} from '@/lib/auth/payload-auth-workarounds'
import { env, requireEnv, sentryReady } from '@/lib/env'
import { schedulerJobs } from '@/scheduler/jobs'
import { schedulerPlugins } from '@/scheduler/plugin'
import stack from '@/stack.config'
import { TENANT_SCOPED_COLLECTIONS, withTenantCleanup } from '@/tenancy/cleanup'
import { withMembershipSync } from '@/tenancy/sync-memberships'
import { tenantPickerOptions, validateTenantMembership } from '@/tenancy/validate-tenant'

const filename = fileURLToPath(import.meta.url)
const dirname = path.dirname(filename)

// payload-auth 3.0.0 logs a harmless adapter error on every session lookup; see the module for details.
silenceKnownPayloadAuthWarnings()

/**
 * Better Auth via payload-auth. Exported so `payload.betterAuth` can be typed from these options
 * (see src/lib/payload.ts).
 */
export const payloadAuthOptions = {
  users: {
    roles: [...ROLES],
    adminRoles: [...ADMIN_ROLES],
    defaultRole: 'user',
    defaultAdminRole: 'admin',
    allowedFields: ['name', 'image', 'onboardedAt'],
  },
  collectionAdminGroup: 'Auth',
  accounts: { collectionOverrides: withHiddenAccountSecrets },
  hidePluginCollections: false,
  betterAuthOptions,
  adminInvitations: {
    sendInviteEmail: async ({ payload, email, url }) => {
      const { emails } = await import('@/emails')
      await emails.adminInvite(payload, email, url)
      return { success: true }
    },
    // payload-auth 3.0.0 creates the first-admin invitation without `expiresAt` although the field
    // is required, which breaks the /admin bootstrap. Default it to 7 days. Remove once fixed upstream.
    collectionOverrides: ({ collection }) => ({
      ...collection,
      fields: collection.fields.map((field): Field => {
        if (field.type === 'date' && field.name === 'expiresAt') {
          return {
            ...field,
            defaultValue: () => new Date(Date.now() + 7 * 24 * 60 * 60 * 1000).toISOString(),
          }
        }
        return field
      }),
    }),
  },
  pluginCollectionOverrides: {
    apiKeys: withStringApiKeyReferences,
    ...(stack.features.organizations
      ? {
        members: withMembershipSync,
        organizations: ({ collection }) =>
          withTenantCleanup({
            ...collection,
            admin: { ...collection.admin, group: 'App' },
            access: {
              ...collection.access,
              // payload-auth makes organizations admin-only. Members must be able to read their own
              // organizations (the multi-tenant plugin narrows this to `id in user.tenants`), otherwise
              // the admin's tenant selector throws for any non-admin visitor.
              read: ({ req }) => Boolean(req.user),
            },
          }),
      }
      : {}),
  },
} satisfies PayloadAuthOptions

const plugins: Plugin[] = [
  // 1. Better Auth first: it creates users, sessions, accounts, organizations, members, subscriptions.
  betterAuthPlugin(payloadAuthOptions),
]

if (stack.features.organizations) {
  // 2. Then the multi-tenant plugin, pointed at the Better Auth organizations collection.
  plugins.push(
    multiTenantPlugin({
      tenantsSlug: 'organizations',
      // Keep in step with TENANT_SCOPED_COLLECTIONS (src/tenancy/cleanup.ts).
      // Empty today: nothing on the site belongs to a customer's organization yet. The plugin still
      // runs, so users carry their `tenants` and the admin has its organization filter ready.
      collections: Object.fromEntries(TENANT_SCOPED_COLLECTIONS.map((slug) => [slug, {}])),
      userHasAccessToAllTenants: (user) => isAdmin(user),
      // API callers may only file documents under organizations they belong to (admins: any), and
      // the admin's tenant picker offers the same set (the plugin's default ignores site admins).
      tenantField: { validate: validateTenantMembership, filterOptions: tenantPickerOptions },
      tenantsArrayField: {
        includeDefaultField: true,
        arrayFieldName: 'tenants',
        arrayTenantFieldName: 'tenant',
        rowFields: [
          {
            name: 'role',
            type: 'text',
            admin: { readOnly: true, description: 'Mirrors the Better Auth membership role.' },
          },
        ],
        // Memberships are managed by Better Auth; the array is derived (see src/tenancy).
        arrayFieldAccess: {
          create: ({ req }) => isAdmin(req.user),
          update: ({ req }) => isAdmin(req.user),
        },
      },
      useTenantsCollectionAccess: true,
      cleanupAfterTenantDelete: true,
    }),
  )
}

// 3. Error monitoring. The official Payload plugin reports admin and API failures (500s by
// default) through the same SDK instance the rest of the app uses, so Payload's errors and the
// app's arrive in one project with one trail of breadcrumbs. Skipped entirely without a DSN.
if (sentryReady) {
  plugins.push(
    sentryPlugin({
      Sentry,
      options: {
        // 404s and permission denials are normal traffic, not incidents: 500s only by default.
        // Add codes here (e.g. [401, 403]) if you want them tracked.
        captureErrors: [],
        context: ({ defaultContext }) => ({
          ...defaultContext,
          tags: { ...defaultContext.tags, source: 'payload' },
        }),
      },
    }),
  )
}

// 4. Transactional emails. Without the emails plugin the app still sends every message in
// src/emails/index.ts through Payload's email adapter; with it, the copy moves into the admin.
// Scaffold with `create-payload-stack --emails` to fill this in (keep the markers).
// emails-plugin-config-start
plugins.push(
  emailsPlugin({
    // The catalogue, filtered by the features in stack.config.ts (src/emails/definitions).
    emails: emailDefinitions,
    // Branding lives in code; editors own the words (src/emails/template.tsx).
    templates: { default: StackEmailTemplate },
    // {{site.name}}, {{support.email}}, {{url.dashboard}} … in every email (src/emails/variables.ts).
    globalVariables,
    globalVariableManifest,
    // Every send recorded, for 90 days. Set enabled: false to keep no record at all.
    log: { enabled: true, retentionDays: 90 },
    settings: { mediaCollection: 'media' },
    // Administrators only: with open sign-up, "signed in" is not "works here" (src/emails/guard.ts).
    access: emailAccess,
  }),
  adminOnlyEmailEndpoints,
)
// emails-plugin-config-end

// 5. Consent, cookie banner and legal pages. Empty without the Cookie Consent plugin; scaffold
// with `create-payload-stack --consent` to fill it in (src/consent/plugin.ts).
plugins.push(...consentPlugins)

// 6. Scheduled and recurring actions. Empty without the Action Scheduler plugin; scaffold
// with `create-payload-stack --scheduler` to fill it in (src/scheduler/plugin.ts).
plugins.push(...schedulerPlugins)

// 7. Media storage (the CLI writes your choice here; keep the markers so it can be swapped again).
// storage-adapter-config-start
// Cloudflare R2 through its S3-compatible API. Without R2_BUCKET uploads stay on local disk (./media).
if (env.R2_BUCKET) {
  plugins.push(
    s3Storage({
      collections: {
        media: env.R2_PUBLIC_URL
          ? {
              // Serve files from the bucket's public URL or custom domain instead of through Payload.
              disablePayloadAccessControl: true,
              generateFileURL: ({ filename, prefix }) =>
                `${env.R2_PUBLIC_URL}/${prefix ? `${prefix}/${filename}` : filename}`,
            }
          : true,
      },
      bucket: env.R2_BUCKET,
      config: {
        credentials: {
          accessKeyId: requireEnv('R2_ACCESS_KEY_ID', 'for Cloudflare R2'),
          secretAccessKey: requireEnv('R2_SECRET_ACCESS_KEY', 'for Cloudflare R2'),
        },
        // R2 requires region "auto" and path-style addressing.
        region: 'auto',
        endpoint: requireEnv('R2_ENDPOINT', 'for Cloudflare R2'),
        forcePathStyle: true,
      },
    }),
  )
}
// storage-adapter-config-end

export default buildConfig({
  admin: {
    user: Users.slug,
    importMap: { baseDir: path.resolve(dirname) },
    components: {
      providers: [{ path: '@/components/posthog-identify', exportName: 'PostHogIdentify' }],
    },
    meta: {
      titleSuffix: ` | ${stack.name}`,
    },
  },
  collections: [
    // The site's own content.
    Products,
    Plugins,
    RoadmapItems,
    CaseStudies,
    ContactSubmissions,
    ProWaitlist,
    ProLicenses,
    ProCliRequests,
    Media,
    // Accounts (Payload Stack).
    Users,
    ...(stack.features.organizations ? [Organizations] : []),
    ...legalCollections,
  ],
  editor: lexicalEditor(),
  secret: env.PAYLOAD_SECRET,
  serverURL: stack.url,
  cors: [stack.url],
  csrf: [stack.url],
  typescript: {
    outputFile: path.resolve(dirname, 'payload-types.ts'),
  },
  // database-adapter-config-start
  db: postgresAdapter({
    pool: {
      connectionString: env.DATABASE_URL,
    },
  }),
  // database-adapter-config-end
  email: env.RESEND_API_KEY
    ? resendAdapter({
        apiKey: env.RESEND_API_KEY,
        defaultFromAddress: env.EMAIL_FROM,
        defaultFromName: env.EMAIL_FROM_NAME ?? stack.name,
      })
    : undefined,
  // Who runs the job queue, and who may ask it to. Undefined without the Action Scheduler:
  // see src/scheduler/jobs.ts.
  jobs: schedulerJobs,
  sharp,
  plugins,
  onInit: async (payload) => {
    // Seeding must never take the app down: a transient database error, or two cold starts
    // racing on the first insert, would otherwise fail init for every request.
    try {
      await seed(payload)
      await seedLegal(payload)
    } catch (err) {
      payload.logger.error({ err }, 'Seeding skipped')
    }
  },
})
