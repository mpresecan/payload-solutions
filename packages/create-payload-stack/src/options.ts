import type { AgentKey } from './agents'
import type { DbKey } from './databases'
import type { ProChoice } from './pro'
import type { RunnerKey } from './scheduler'
import type { StorageKey } from './storage'

export const AUTH_METHODS = ['email-password', 'magic-link', 'passkey'] as const
export type AuthMethod = (typeof AUTH_METHODS)[number]

export const SOCIAL_PROVIDERS = ['google', 'github'] as const
export type SocialProvider = (typeof SOCIAL_PROVIDERS)[number]

export type BillingMode = 'organization' | 'user' | 'none'

export type PackageManager = 'pnpm' | 'npm' | 'yarn' | 'bun'

/** Everything the prompts (or flags) decide. Passed to the configure step. */
export interface ProjectOptions {
  name: string
  slug: string
  directory: string
  db: DbKey
  connectionString: string
  authMethods: AuthMethod[]
  social: SocialProvider[]
  organizations: boolean
  billing: BillingMode
  /** Media storage adapter, or 'none' for local disk. */
  storage: StorageKey
  /** Manage transactional email copy in the Payload admin with the Transactional Emails plugin. */
  emails: boolean
  /** Cookie banner, consent records and audited legal pages with the Cookie Consent plugin. */
  consent: boolean
  /** Scheduled and recurring actions with the Action Scheduler plugin. */
  scheduler: boolean
  /** What runs the job queue. Only meaningful with `scheduler`. */
  runner: RunnerKey
  /** Coding agents to set up skills and MCP servers for. AGENTS.md ships either way. */
  agents: AgentKey[]
  /** A Payload Stack Pro vertical to install on top of the scaffold, or 'none'. */
  pro: ProChoice
  packageManager: PackageManager
  install: boolean
  git: boolean
}

/** Raw CLI flags after parsing. */
export interface CliFlags {
  name?: string
  db?: string
  connectionString?: string
  auth?: string
  social?: string
  organizations?: boolean
  billing?: string
  storage?: string
  emails?: boolean
  consent?: boolean
  scheduler?: boolean
  runner?: string
  agents?: string
  pro?: string
  packageManager?: PackageManager
  install: boolean
  git: boolean
  defaults: boolean
  branch: string
  localTemplate?: string
  dryRun: boolean
  help: boolean
  version: boolean
}
