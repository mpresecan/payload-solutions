import type { CollectionConfig } from 'payload'

import { adminOnly, adminOnlyField } from '@/access'

/**
 * A Payload Stack Pro licence: one per account.
 *
 * Nothing here is reachable through the public API. The licence page and the CLI endpoints read
 * and write through src/lib/pro-licence.ts with the session or the key they were given, so a
 * signed-in visitor can never list licences or read someone else's key.
 *
 * Three ways to end a licence: set `status` to revoked here (one licence, or many with the list
 * view's bulk edit), give it an `expiresAt`, or end every free licence at once with the
 * PRO_FREE_LICENCES environment switch.
 *
 * The key is stored as issued, not hashed, so the licence page can show it again. It grants
 * downloads only, and the owner can replace it at any time.
 */
export const ProLicenses: CollectionConfig = {
  slug: 'pro-licenses',
  labels: { singular: 'Pro licence', plural: 'Pro licences' },
  admin: { group: 'Pro', useAsTitle: 'email', defaultColumns: ['email', 'plan', 'status', 'claimedAt', 'lastUsedAt'] },
  access: { read: adminOnly, create: adminOnly, update: adminOnly, delete: adminOnly },
  fields: [
    { name: 'user', type: 'relationship', relationTo: 'users', required: true, unique: true, index: true },
    { name: 'email', type: 'text', admin: { description: 'The account email when the licence was claimed.' } },
    {
      name: 'plan',
      type: 'select',
      required: true,
      defaultValue: 'alpha',
      options: [{ label: 'Free (alpha and beta)', value: 'alpha' }],
    },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'active',
      options: [
        { label: 'Active', value: 'active' },
        { label: 'Revoked', value: 'revoked' },
      ],
    },
    { name: 'key', type: 'text', required: true, unique: true, index: true, access: { read: adminOnlyField, update: adminOnlyField } },
    { name: 'claimedAt', type: 'date', required: true },
    {
      name: 'expiresAt',
      type: 'date',
      admin: { description: 'Optional. The licence stops working after this moment. Empty means no end date of its own.' },
    },
    { name: 'lastUsedAt', type: 'date', admin: { description: 'Last download with this licence.' } },
  ],
}

/**
 * A terminal waiting to be approved (the device flow behind `create-payload-stack` and
 * `create-payload-stack pro login`). Rows live for ten minutes; the terminal holds the device code, the
 * browser sees only the short user code.
 */
export const ProCliRequests: CollectionConfig = {
  slug: 'pro-cli-requests',
  labels: { singular: 'CLI sign-in', plural: 'CLI sign-ins' },
  admin: { group: 'Pro', useAsTitle: 'userCode', defaultColumns: ['userCode', 'status', 'client', 'expiresAt'] },
  access: { read: adminOnly, create: adminOnly, update: adminOnly, delete: adminOnly },
  fields: [
    { name: 'deviceCodeHash', type: 'text', required: true, unique: true, index: true },
    { name: 'userCode', type: 'text', required: true, unique: true, index: true },
    {
      name: 'status',
      type: 'select',
      required: true,
      defaultValue: 'pending',
      options: [
        { label: 'Pending', value: 'pending' },
        { label: 'Approved', value: 'approved' },
        { label: 'Used', value: 'used' },
      ],
    },
    { name: 'user', type: 'relationship', relationTo: 'users' },
    { name: 'client', type: 'text', admin: { description: 'What the terminal called itself.' } },
    { name: 'expiresAt', type: 'date', required: true },
  ],
}
