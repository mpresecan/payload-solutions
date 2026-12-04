import 'server-only'

import { createHash, randomBytes, randomInt } from 'node:crypto'

import { env } from '@/lib/env'
import { getPayloadClient } from '@/lib/payload'

/**
 * Payload Stack Pro licences and the terminal sign-in. The only code that touches the
 * `pro-licenses` and `pro-cli-requests` collections: both are closed to the public API, and every
 * function here takes the identity it acts for (a user id from the session, or a key or code the
 * caller presented) as an argument.
 */

export const LICENCE_PLAN = 'alpha' as const
const CLI_REQUEST_TTL_MS = 10 * 60 * 1000
/** No 0/O, 1/I/L: the code is read off a terminal and compared by eye. */
const USER_CODE_ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'

export interface Licence {
  id: number | string
  key: string
  plan: string
  status: 'active' | 'revoked'
  claimedAt: string
  expiresAt?: string | null
  lastUsedAt?: string | null
}

/** Why a licence cannot be used right now, or 'active' when it can. */
export type LicenceState = 'active' | 'revoked' | 'expired' | 'free-period-ended'

/**
 * The one place that decides whether a licence works: its own status, its own end date, and the
 * site-wide switch that ends the free period for every free licence at once.
 */
export function licenceState(
  licence: Pick<Licence, 'status' | 'plan' | 'expiresAt'>,
): LicenceState {
  if (licence.status !== 'active') return 'revoked'
  if (licence.expiresAt && new Date(licence.expiresAt).getTime() <= Date.now()) return 'expired'
  if (licence.plan === LICENCE_PLAN && env.PRO_FREE_LICENCES === 'ended') return 'free-period-ended'
  return 'active'
}

/** Whether a free licence can be claimed today. */
export const freeLicencesOpen = () => env.PRO_FREE_LICENCES === 'open'

type LicenceRow = Licence & { user: number | string | { id: number | string } }

const newKey = () => `psp_${randomBytes(24).toString('hex')}`
const sha256 = (value: string) => createHash('sha256').update(value).digest('hex')
/** Better Auth hands ids over as strings; Postgres ids are integers and Payload validates the type. */
const toId = (id: number | string) => (typeof id === 'string' && /^\d+$/.test(id) ? Number(id) : id)
const userIdOf = (row: LicenceRow) => (typeof row.user === 'object' ? row.user.id : row.user)

export async function getLicence(userId: number | string): Promise<Licence | null> {
  const payload = await getPayloadClient()
  const found = await payload.find({
    collection: 'pro-licenses',
    where: { user: { equals: toId(userId) } },
    depth: 0,
    limit: 1,
    overrideAccess: true,
  })
  return (found.docs[0] as unknown as Licence | undefined) ?? null
}

/**
 * Claims the free licence. Calling it twice returns the licence that already exists; returns null
 * when the account has none and free licences are no longer being given out.
 */
export async function claimLicence(user: {
  id: number | string
  email?: string | null
}): Promise<Licence | null> {
  const existing = await getLicence(user.id)
  if (existing) return existing
  if (!freeLicencesOpen()) return null

  const payload = await getPayloadClient()
  try {
    const created = await payload.create({
      collection: 'pro-licenses',
      data: {
        user: toId(user.id) as never,
        email: user.email ?? undefined,
        plan: LICENCE_PLAN,
        status: 'active',
        key: newKey(),
        claimedAt: new Date().toISOString(),
      },
      overrideAccess: true,
    })
    return created as unknown as Licence
  } catch (error) {
    // Two clicks at once: the unique index on `user` let one through. Return that one.
    const raced = await getLicence(user.id)
    if (raced) return raced
    throw error
  }
}

/** Replaces the key. The old one stops working with this write. */
export async function rotateLicenceKey(userId: number | string): Promise<Licence | null> {
  const licence = await getLicence(userId)
  if (!licence) return null
  const payload = await getPayloadClient()
  const updated = await payload.update({
    collection: 'pro-licenses',
    id: licence.id,
    data: { key: newKey() },
    overrideAccess: true,
  })
  return updated as unknown as Licence
}

export type KeyCheck =
  | { ok: true; licence: Licence & { userId: number | string } }
  | { ok: false; reason: 'unknown' | Exclude<LicenceState, 'active'> }

/** Checks a key and, when it works, records the use. */
export async function checkKey(key: string | null | undefined): Promise<KeyCheck> {
  if (!key || !/^psp_[0-9a-f]{48}$/.test(key)) return { ok: false, reason: 'unknown' }
  const payload = await getPayloadClient()
  const found = await payload.find({
    collection: 'pro-licenses',
    where: { key: { equals: key } },
    depth: 0,
    limit: 1,
    overrideAccess: true,
  })
  const row = found.docs[0] as unknown as LicenceRow | undefined
  if (!row) return { ok: false, reason: 'unknown' }
  const state = licenceState(row)
  if (state !== 'active') return { ok: false, reason: state }
  await payload
    .update({
      collection: 'pro-licenses',
      id: row.id,
      data: { lastUsedAt: new Date().toISOString() },
      overrideAccess: true,
    })
    .catch(() => undefined)
  return { ok: true, licence: { ...row, userId: userIdOf(row) } }
}

/** The JSON answer for a key that did not pass: 401 for a key we do not know, 403 for a licence that ended. */
export function keyRefusal(check: Extract<KeyCheck, { ok: false }>): Response {
  return check.reason === 'unknown'
    ? Response.json({ error: 'invalid_licence' }, { status: 401 })
    : Response.json({ error: 'licence_ended', reason: check.reason }, { status: 403 })
}

/** `Authorization: Bearer psp_…` */
export function keyFromRequest(request: Request): string | null {
  const header = request.headers.get('authorization') ?? ''
  const match = /^Bearer\s+(\S+)$/i.exec(header)
  return match ? match[1]! : null
}

// ---- Terminal sign-in ---------------------------------------------------------------------------

export interface CliRequest {
  id: number | string
  userCode: string
  status: 'pending' | 'approved' | 'used'
  client?: string | null
  expiresAt: string
  user?: number | string | { id: number | string } | null
}

const expired = (request: CliRequest) => new Date(request.expiresAt).getTime() < Date.now()

function newUserCode(): string {
  const pick = () =>
    Array.from({ length: 4 }, () => USER_CODE_ALPHABET[randomInt(USER_CODE_ALPHABET.length)]).join(
      '',
    )
  return `${pick()}-${pick()}`
}

export const normalizeUserCode = (code: string) => code.trim().toUpperCase()

/** Step 1, from the terminal: returns the secret device code and the short code for the browser. */
export async function startCliRequest(client?: string) {
  const payload = await getPayloadClient()
  const deviceCode = randomBytes(32).toString('hex')
  const created = await payload.create({
    collection: 'pro-cli-requests',
    data: {
      deviceCodeHash: sha256(deviceCode),
      userCode: newUserCode(),
      status: 'pending',
      client: client?.slice(0, 80),
      expiresAt: new Date(Date.now() + CLI_REQUEST_TTL_MS).toISOString(),
    },
    overrideAccess: true,
  })
  // Old rows are of no use to anyone; clear them whenever a new one is made.
  await payload
    .delete({
      collection: 'pro-cli-requests',
      where: { expiresAt: { less_than: new Date().toISOString() } },
      overrideAccess: true,
    })
    .catch(() => undefined)
  return {
    deviceCode,
    userCode: (created as unknown as CliRequest).userCode,
    expiresIn: CLI_REQUEST_TTL_MS / 1000,
  }
}

/** Step 2, in the browser: the pending request a user code names, or null. */
export async function findCliRequest(userCode: string): Promise<CliRequest | null> {
  const payload = await getPayloadClient()
  const found = await payload.find({
    collection: 'pro-cli-requests',
    where: { userCode: { equals: normalizeUserCode(userCode) } },
    depth: 0,
    limit: 1,
    overrideAccess: true,
  })
  const request = found.docs[0] as unknown as CliRequest | undefined
  if (!request || expired(request)) return null
  return request
}

/** Step 2, the click: ties the waiting terminal to the signed-in user. */
export async function approveCliRequest(
  userCode: string,
  userId: number | string,
): Promise<boolean> {
  const request = await findCliRequest(userCode)
  if (!request || request.status !== 'pending') return false
  const payload = await getPayloadClient()
  await payload.update({
    collection: 'pro-cli-requests',
    id: request.id,
    data: { status: 'approved', user: toId(userId) as never },
    overrideAccess: true,
  })
  return true
}

export type CliPollResult =
  | { state: 'pending' }
  | { state: 'expired' }
  | { state: 'no-licence' }
  | { state: 'approved'; key: string; plan: string }

/** Step 3, from the terminal: hands the key over once, then the request is spent. */
export async function pollCliRequest(deviceCode: string): Promise<CliPollResult> {
  if (!/^[0-9a-f]{64}$/.test(deviceCode)) return { state: 'expired' }
  const payload = await getPayloadClient()
  const found = await payload.find({
    collection: 'pro-cli-requests',
    where: { deviceCodeHash: { equals: sha256(deviceCode) } },
    depth: 0,
    limit: 1,
    overrideAccess: true,
  })
  const request = found.docs[0] as unknown as CliRequest | undefined
  if (!request || expired(request) || request.status === 'used') return { state: 'expired' }
  if (request.status === 'pending' || !request.user) return { state: 'pending' }

  const userId = typeof request.user === 'object' ? request.user.id : request.user
  const licence = await getLicence(userId)
  if (!licence || licenceState(licence) !== 'active') return { state: 'no-licence' }

  await payload.update({
    collection: 'pro-cli-requests',
    id: request.id,
    data: { status: 'used' },
    overrideAccess: true,
  })
  return { state: 'approved', key: licence.key, plan: licence.plan }
}
