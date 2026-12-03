import { defineEmail } from '@payload-solutions/plugin-emails'

import { as, linkInput, linkVariables, resolveLink, str } from './shared'

/**
 * Sign-in and identity emails: the ones Better Auth triggers on its own.
 *
 * Every definition names the call site in `trigger`, so an editor reading the admin knows what
 * makes the message go out, and a developer knows where to look.
 */

export const emailVerification = defineEmail({
  slug: 'email-verification',
  label: 'Verify email address',
  description: 'Confirms that a new address belongs to the person signing up.',
  trigger: 'Better Auth emailVerification.sendVerificationEmail',
  group: 'Auth',
  audience: 'user',
  required: true,
  inputSchema: linkInput({ expiresIn: 60 }),
  variables: linkVariables({ expires: 60, url: 'https://example.com/auth/verify-email?token=…' }),
  resolve: ({ input }) => resolveLink(input, 60),
  to: ({ variables }) => str(variables.email),
  defaults: {
    subject: 'Verify your email address for {{site.name}}',
    preheader: 'One click and your account is ready.',
    body: `
Confirm that **{{email}}** is your address and your {{site.name}} account is ready to use.

<Button label="Verify email address" url="{{url}}" />

The link is valid for {{expires.in}} minutes. If you did not create an account, you can ignore this message — nothing happens until the link is used.
`,
  },
  sample: { email: 'ada@example.com', expiresIn: 60, url: 'https://example.com/auth/verify-email?token=sample' },
})

export const adminInvite = defineEmail({
  slug: 'admin-invite',
  label: 'Admin panel invitation',
  description: 'Invites someone to administer the Payload admin panel.',
  trigger: 'payload-auth adminInvitations.sendInviteEmail',
  group: 'Auth',
  audience: 'user',
  inputSchema: [
    { name: 'email', type: 'email', required: true },
    { name: 'url', type: 'text', required: true },
    { name: 'expiresIn', type: 'number', defaultValue: 72, admin: { description: 'Validity in hours' } },
  ],
  variables: {
    email: { example: 'ada@example.com' },
    url: { description: 'Invitation link', example: 'https://example.com/admin/create-first-user', type: 'url' },
    'expires.hours': { description: 'Validity in hours', example: 72, type: 'number' },
  },
  resolve: ({ input }) => {
    const { email, expiresIn, url } = as<{ email: string; expiresIn?: number; url: string }>(input)
    return { email, url, 'expires.hours': expiresIn ?? 72 }
  },
  to: ({ variables }) => str(variables.email),
  defaults: {
    subject: 'You have been invited to administer {{site.name}}',
    preheader: 'Set up your admin account.',
    body: `
You have been given access to the {{site.name}} admin panel, where content, users and settings are managed.

<Button label="Set up your admin account" url="{{url}}" />

The invitation expires in {{expires.hours}} hours. If you were not expecting it, ignore this message.
`,
  },
  sample: { email: 'ada@example.com', expiresIn: 72, url: 'https://example.com/admin' },
})
