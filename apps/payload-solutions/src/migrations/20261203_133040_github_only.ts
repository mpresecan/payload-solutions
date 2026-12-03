import { MigrateDownArgs, MigrateUpArgs } from '@payloadcms/db-postgres'

/**
 * Sign-in becomes GitHub only and organizations are switched off (src/stack.config.ts).
 *
 * This migration deliberately changes nothing. The new configuration needs no new table or
 * column; all it leaves behind is unused schema: the `organizations`, `members`, `invitations`,
 * `users_tenants`, `passkeys` and `two_factors` tables, `users.two_factor_enabled`,
 * `sessions.active_organization_id`, and their columns on `payload_locked_documents_rels`.
 *
 * They are kept on purpose:
 *   - Preview and Production share one database, and a preview build runs `payload migrate`.
 *     Dropping the tables there would break the production deployment that still uses them.
 *   - Nothing is lost if organizations are switched back on.
 *
 * The snapshot next to this file (20261203_133040_github_only.json) describes the schema without
 * them, so later migrations diff from the right place. Drop the leftovers by hand, in a migration
 * of their own, once Preview has its own database and nothing reads them.
 */
export async function up(_args: MigrateUpArgs): Promise<void> {}

export async function down(_args: MigrateDownArgs): Promise<void> {}
