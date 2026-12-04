import type { CollectionConfig } from 'payload'

import { adminOnly, anyone } from '@/access'
import { PRO_STAGES, PRO_VERTICALS } from '@/lib/pro'

export { Organizations } from './Organizations'
export { ProCliRequests, ProLicenses } from './ProLicenses'
export { Users } from './Users'

/**
 * Access on this site, since it became a Payload Stack instance: anyone can sign up, so "signed in"
 * no longer means "works here". Every write to site content, and every read of what visitors send
 * us (contact submissions, the Pro waitlist), is for site administrators only — the `admin` role
 * managed by Better Auth's admin plugin (src/access).
 */

export const Media: CollectionConfig = {
  slug: 'media',
  admin: { group: 'Content' },
  access: { read: anyone, create: adminOnly, update: adminOnly, delete: adminOnly },
  upload: { mimeTypes: ['image/*'] },
  fields: [{ name: 'alt', type: 'text', required: true }],
}

const STATUS_OPTIONS = [
  { label: 'Available', value: 'available' },
  { label: 'In progress', value: 'in-progress' },
  { label: 'Planned', value: 'planned' },
] as const

/** Payload Stack, Payload Clock, and whatever ships next. */
export const Products: CollectionConfig = {
  slug: 'products',
  admin: { useAsTitle: 'name', group: 'Catalogue', defaultColumns: ['name', 'status', 'order'] },
  access: { read: anyone, create: adminOnly, update: adminOnly, delete: adminOnly },
  defaultSort: 'order',
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'slug', type: 'text', required: true, unique: true, admin: { position: 'sidebar' } },
    { name: 'tagline', type: 'text', required: true },
    { name: 'description', type: 'textarea', required: true },
    { name: 'status', type: 'select', options: [...STATUS_OPTIONS], defaultValue: 'planned', required: true, admin: { position: 'sidebar' } },
    { name: 'url', type: 'text', admin: { description: 'Product website' } },
    { name: 'docsPath', type: 'text', admin: { description: 'Path under /docs, e.g. /docs/payload-stack' } },
    { name: 'command', type: 'text', admin: { description: 'Install / scaffold command, if any' } },
    { name: 'order', type: 'number', defaultValue: 0, admin: { position: 'sidebar' } },
    {
      name: 'highlights',
      type: 'array',
      fields: [{ name: 'text', type: 'text', required: true }],
    },
  ],
}

/** Payload plugins built for the community. */
export const Plugins: CollectionConfig = {
  slug: 'plugins',
  admin: { useAsTitle: 'name', group: 'Catalogue', defaultColumns: ['name', 'packageName', 'status', 'order'] },
  access: { read: anyone, create: adminOnly, update: adminOnly, delete: adminOnly },
  defaultSort: 'order',
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'slug', type: 'text', required: true, unique: true, admin: { position: 'sidebar' } },
    { name: 'packageName', type: 'text', admin: { description: 'npm package, e.g. @payload-solutions/plugin-emails' } },
    { name: 'summary', type: 'text', required: true },
    { name: 'description', type: 'textarea' },
    { name: 'status', type: 'select', options: [...STATUS_OPTIONS], defaultValue: 'planned', required: true, admin: { position: 'sidebar' } },
    { name: 'docsPath', type: 'text' },
    { name: 'repoUrl', type: 'text' },
    { name: 'order', type: 'number', defaultValue: 0, admin: { position: 'sidebar' } },
  ],
}

/** Public roadmap. */
export const RoadmapItems: CollectionConfig = {
  slug: 'roadmap-items',
  labels: { singular: 'Roadmap item', plural: 'Roadmap' },
  admin: { useAsTitle: 'title', group: 'Catalogue', defaultColumns: ['title', 'stage', 'quarter', 'order'] },
  access: { read: anyone, create: adminOnly, update: adminOnly, delete: adminOnly },
  defaultSort: 'order',
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'description', type: 'textarea', required: true },
    {
      name: 'stage',
      type: 'select',
      required: true,
      defaultValue: 'planned',
      options: [
        { label: 'Shipped', value: 'shipped' },
        { label: 'In progress', value: 'in-progress' },
        { label: 'Planned', value: 'planned' },
        { label: 'Exploring', value: 'exploring' },
      ],
      admin: { position: 'sidebar' },
    },
    { name: 'quarter', type: 'text', admin: { position: 'sidebar', description: 'e.g. Q4 2026' } },
    { name: 'link', type: 'text', admin: { description: 'Issue, PR or docs link' } },
    { name: 'order', type: 'number', defaultValue: 0, admin: { position: 'sidebar' } },
  ],
}

/** Messages from the contact form. Read in the admin; optionally forwarded by email. */
export const ContactSubmissions: CollectionConfig = {
  slug: 'contact-submissions',
  labels: { singular: 'Contact submission', plural: 'Contact submissions' },
  admin: { useAsTitle: 'email', group: 'Inbox', defaultColumns: ['email', 'company', 'topic', 'createdAt'] },
  access: { read: adminOnly, create: anyone, update: adminOnly, delete: adminOnly },
  fields: [
    { name: 'name', type: 'text', required: true },
    { name: 'email', type: 'email', required: true },
    { name: 'company', type: 'text' },
    {
      name: 'topic',
      type: 'select',
      required: true,
      options: [
        { label: 'Build a SaaS on Payload', value: 'saas' },
        { label: 'Payload Stack support', value: 'stack' },
        { label: 'Plugin or integration', value: 'plugin' },
        { label: 'Something else', value: 'other' },
      ],
    },
    { name: 'message', type: 'textarea', required: true },
    { name: 'budget', type: 'text' },
    {
      // Which page the form was sent from (home, a case study), so we can see what converts.
      name: 'source',
      type: 'text',
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      // Proof of consent (GDPR Art. 7(1)): when the sender ticked the privacy checkbox, and
      // which version of the privacy policy it pointed to.
      name: 'consentedAt',
      type: 'date',
      admin: { position: 'sidebar', readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
    },
    {
      name: 'consentPolicyVersion',
      type: 'text',
      admin: { position: 'sidebar', readOnly: true },
    },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'new',
      options: [
        { label: 'New', value: 'new' },
        { label: 'Replied', value: 'replied' },
        { label: 'Closed', value: 'closed' },
      ],
      admin: { position: 'sidebar' },
      access: { create: () => false },
    },
  ],
}

/**
 * Client work, written up. Published entries render at /case-studies and /case-studies/<slug>,
 * reached from the "Work with us" section. Every field here exists to move a reader from "who did this" to "start a project": the outcomes row is the scan, the facts
 * column answers "is this like us", the closing prompt is the hand-off to the form.
 *
 * Drafts are on: a write-up can sit unpublished while the client signs it off.
 */
export const CaseStudies: CollectionConfig = {
  slug: 'case-studies',
  labels: { singular: 'Case study', plural: 'Case studies' },
  admin: {
    useAsTitle: 'title',
    group: 'Content',
    defaultColumns: ['title', 'client', 'publishedAt', '_status'],
    preview: (doc) => (doc?.slug ? `/case-studies/${String(doc.slug)}` : null),
  },
  access: {
    read: ({ req }) => (req.user ? true : { _status: { equals: 'published' } }),
    create: adminOnly,
    update: adminOnly,
    delete: adminOnly,
  },
  versions: { drafts: true },
  defaultSort: '-publishedAt',
  fields: [
    { name: 'title', type: 'text', required: true, admin: { description: 'The headline: the outcome, not the client name.' } },
    { name: 'slug', type: 'text', required: true, unique: true, index: true, admin: { position: 'sidebar' } },
    { name: 'client', type: 'text', required: true, admin: { position: 'sidebar' } },
    { name: 'clientUrl', type: 'text', admin: { position: 'sidebar' } },
    { name: 'publishedAt', type: 'date', required: true, admin: { position: 'sidebar' } },
    { name: 'featured', type: 'checkbox', defaultValue: false, admin: { position: 'sidebar', description: 'Reserved for a home page carousel once there are several case studies.' } },
    {
      name: 'summary',
      type: 'textarea',
      required: true,
      admin: { description: 'Two sentences under the headline. Also the meta description and the card text.' },
    },
    {
      type: 'row',
      fields: [
        { name: 'industry', type: 'text', admin: { width: '33%' } },
        { name: 'location', type: 'text', admin: { width: '33%' } },
        { name: 'engagement', type: 'text', admin: { width: '33%', description: 'e.g. Consulting, 3 weeks' } },
      ],
    },
    { name: 'author', type: 'text', defaultValue: 'Michael Presecan' },
    {
      name: 'outcomes',
      type: 'array',
      maxRows: 4,
      admin: { description: 'The numbers a reader scans first. Only figures you can stand behind.' },
      fields: [
        { name: 'value', type: 'text', required: true },
        { name: 'label', type: 'text', required: true },
        { name: 'source', type: 'text', admin: { description: 'Optional: who measured it, shown as a footnote.' } },
      ],
    },
    {
      name: 'builtWith',
      type: 'array',
      fields: [{ name: 'name', type: 'text', required: true }],
    },
    { name: 'content', type: 'richText', required: true },
    {
      name: 'quote',
      type: 'group',
      admin: { description: 'Only a quote the person said or published. Leave empty otherwise.' },
      fields: [
        { name: 'text', type: 'textarea' },
        { name: 'author', type: 'text' },
        { name: 'role', type: 'text' },
        { name: 'sourceUrl', type: 'text' },
      ],
    },
    {
      name: 'cta',
      type: 'group',
      label: 'Closing prompt',
      admin: { description: 'The heading and line above the contact form at the end of the page.' },
      fields: [
        { name: 'title', type: 'text' },
        { name: 'body', type: 'textarea' },
      ],
    },
  ],
}

/**
 * The Payload Stack Pro waitlist. Lives on payload.solutions, not payloadstack.com, because the
 * Pro licence will be bought through an account here. One row per email: signing up again
 * updates the row instead of failing, so a visitor can change their vote.
 */
export const ProWaitlist: CollectionConfig = {
  slug: 'pro-waitlist',
  labels: { singular: 'Pro waitlist signup', plural: 'Pro waitlist' },
  admin: {
    useAsTitle: 'email',
    group: 'Inbox',
    defaultColumns: ['email', 'verticals', 'stage', 'status', 'createdAt'],
    description: 'People waiting for Payload Stack Pro, and which verticals they want first.',
  },
  access: { read: adminOnly, create: adminOnly, update: adminOnly, delete: adminOnly },
  defaultSort: '-createdAt',
  fields: [
    { name: 'email', type: 'email', required: true, unique: true, index: true },
    { name: 'name', type: 'text' },
    {
      name: 'verticals',
      type: 'select',
      hasMany: true,
      options: PRO_VERTICALS.map(({ label, value }) => ({ label, value })),
      admin: { description: 'The verticals they want. Drives what ships first.' },
    },
    { name: 'otherVertical', type: 'text', admin: { description: 'A vertical we did not list.' } },
    {
      name: 'stage',
      type: 'select',
      options: PRO_STAGES.map(({ label, value }) => ({ label, value })),
    },
    { name: 'building', type: 'textarea', admin: { description: 'What they said they are building.' } },
    { name: 'source', type: 'text', admin: { position: 'sidebar', readOnly: true } },
    {
      // Proof of consent (GDPR Art. 7(1)), as on contact submissions.
      name: 'consentedAt',
      type: 'date',
      admin: { position: 'sidebar', readOnly: true, date: { pickerAppearance: 'dayAndTime' } },
    },
    { name: 'consentPolicyVersion', type: 'text', admin: { position: 'sidebar', readOnly: true } },
    {
      name: 'status',
      type: 'select',
      defaultValue: 'waiting',
      options: [
        { label: 'Waiting', value: 'waiting' },
        { label: 'Invited', value: 'invited' },
        { label: 'Customer', value: 'customer' },
        { label: 'Removed', value: 'removed' },
      ],
      admin: { position: 'sidebar' },
    },
  ],
}
