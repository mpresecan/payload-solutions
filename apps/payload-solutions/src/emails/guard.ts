import type { Config, Endpoint, Plugin } from 'payload'

import { adminOnly, isAdmin } from '@/access'

/**
 * Who may touch the transactional emails, now that anyone can sign up.
 *
 * `@payload-solutions/plugin-emails` 0.1.x treats "signed in" as "editor": its collections default
 * to any authenticated user, and its preview and send-test endpoints check only that there is a
 * user, loading the email with `overrideAccess`. That was right when the only people with an
 * account were the site's editors. On a site with open sign-up it would let a customer rewrite the
 * copy of every automated email, read the send log, and have the site send a branded message to an
 * address of their choosing.
 *
 * Two layers close it:
 *   - `emailAccess` goes to the plugin's `access` option: collections and the settings global
 *     become administrators-only.
 *   - `adminOnlyEmailEndpoints` runs after the plugin and puts the same check in front of the
 *     endpoints the plugin registered, which do not consult that option.
 *
 * Remove the second once the plugin's endpoints honour `access` themselves.
 */
export const emailAccess = { delete: adminOnly, read: adminOnly, update: adminOnly }

const EMAIL_COLLECTIONS = new Set(['transactional-emails', 'email-log'])

const guard = (endpoint: Endpoint): Endpoint => ({
  ...endpoint,
  handler: async (req) => {
    if (!isAdmin(req.user)) {
      return Response.json({ message: req.user ? 'Forbidden' : 'Unauthorized' }, { status: req.user ? 403 : 401 })
    }
    return endpoint.handler(req)
  },
})

/** The plugin's one root endpoint: the design preview behind Emails → Settings. */
const ROOT_EMAIL_ENDPOINTS = new Set(['/email-templates/preview'])

export const adminOnlyEmailEndpoints: Plugin = (config: Config): Config => ({
  ...config,
  endpoints: (config.endpoints ?? []).map((endpoint) => (ROOT_EMAIL_ENDPOINTS.has(endpoint.path) ? guard(endpoint) : endpoint)),
  collections: (config.collections ?? []).map((collection) =>
    EMAIL_COLLECTIONS.has(collection.slug) && Array.isArray(collection.endpoints)
      ? { ...collection, endpoints: collection.endpoints.map(guard) }
      : collection,
  ),
})
