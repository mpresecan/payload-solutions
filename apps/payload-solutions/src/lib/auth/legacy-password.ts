/**
 * Passwords set before payload.solutions became a Payload Stack instance.
 *
 * Until then the site's editors signed in with Payload's own auth, which stores a PBKDF2 hash and a
 * salt on the user. Better Auth keeps passwords on a `credential` account and hashes with scrypt,
 * so those hashes cannot simply be copied across. The `stack_accounts` migration moves each one
 * into an account as `payload:<salt>:<hash>`, and `verifyPassword` below recognises that shape and
 * checks it the way Payload did — so nobody had to reset a password on the day of the switch.
 *
 * Nothing is ever written in this format again: changing or resetting a password stores a normal
 * Better Auth hash, and this file can go once no account password starts with `payload:`.
 */
import { pbkdf2, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'

import { verifyPassword as verifyBetterAuthPassword } from 'better-auth/crypto'

const pbkdf2Async = promisify(pbkdf2)

export const LEGACY_PREFIX = 'payload:'

/** Payload >= 3.8x: 600 000 rounds, 32 bytes, stored with this prefix. Before that: 25 000 rounds, 512 bytes, bare hex. */
const CURRENT_PAYLOAD_PREFIX = 'pbkdf2-sha256-v1:'

async function verifyLegacyPayloadPassword(stored: string, password: string): Promise<boolean> {
  const rest = stored.slice(LEGACY_PREFIX.length)
  const separator = rest.indexOf(':')
  if (separator <= 0) return false
  const salt = rest.slice(0, separator)
  const hash = rest.slice(separator + 1)

  const current = hash.startsWith(CURRENT_PAYLOAD_PREFIX)
  const expected = Buffer.from(current ? hash.slice(CURRENT_PAYLOAD_PREFIX.length) : hash, 'hex')
  if (expected.length === 0) return false

  const actual = await pbkdf2Async(password, salt, current ? 600_000 : 25_000, current ? 32 : 512, 'sha256')
  return actual.length === expected.length && timingSafeEqual(actual, expected)
}

/** Better Auth's `emailAndPassword.password.verify`: migrated Payload hashes first, scrypt otherwise. */
export async function verifyPassword({ hash, password }: { hash: string; password: string }): Promise<boolean> {
  if (hash.startsWith(LEGACY_PREFIX)) return verifyLegacyPayloadPassword(hash, password)
  return verifyBetterAuthPassword({ hash, password })
}
