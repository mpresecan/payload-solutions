import * as p from '@clack/prompts'
import { execa } from 'execa'
import { existsSync } from 'node:fs'
import path from 'node:path'
import pc from 'picocolors'

import { AGENT_CHOICES, AGENT_KEYS, parseAgents, type AgentKey } from './agents'
import { configureProject } from './configure'
import { DB_CHOICES, DB_KEYS, defaultConnectionString, type DbKey } from './databases'
import {
  AUTH_METHODS,
  SOCIAL_PROVIDERS,
  type AuthMethod,
  type BillingMode,
  type CliFlags,
  type PackageManager,
  type ProjectOptions,
  type SocialProvider,
} from './options'
import { RUNNER_CHOICES, RUNNER_KEYS, type RunnerKey } from './scheduler'
import { STORAGE_ADAPTER_KEYS, STORAGE_CHOICES, STORAGE_KEYS, type StorageKey } from './storage'
import { copyLocalTemplate, downloadTemplate } from './template'
import { PRO_CHOICES, PRO_DOCS, PRO_KEYS, PRO_PROMPT, type ProChoice, installProVertical, parsePro, proRetryCommand } from './pro'
import { detectPackageManager, installCommand, isDirectoryEmpty, runCommand, slugify } from './utils'

const DOCS = 'https://payload.solutions/docs/payload-stack'
const CONSENT_DOCS = 'https://payload.solutions/docs/plugins/payload-consent/audit'

function bail(message = 'Cancelled.'): never {
  p.cancel(message)
  process.exit(1)
}

function guard<T>(value: T | symbol): T {
  if (p.isCancel(value)) bail()
  return value as T
}

function parseList<T extends string>(raw: string | undefined, allowed: readonly T[], flag: string): T[] | undefined {
  if (raw === undefined) return undefined
  const items = raw.split(',').map((s) => s.trim()).filter(Boolean) as T[]
  for (const item of items) {
    if (!allowed.includes(item)) bail(`Unknown value "${item}" for ${flag}. Allowed: ${allowed.join(', ')}`)
  }
  return items
}

function listWords(items: readonly string[]) {
  if (items.length <= 1) return items.join('')
  return `${items.slice(0, -1).join(', ')} and ${items[items.length - 1]}`
}

export async function run(flags: CliFlags, positionalName?: string) {
  console.log()
  p.intro(pc.bgWhite(pc.black(' create-payload-stack ')))

  // 1. Project name
  const providedName = flags.name ?? positionalName
  const name = flags.defaults && !providedName ? 'my-saas' : providedName ?? guard(
    await p.text({
      message: 'Project name',
      placeholder: 'my-saas',
      defaultValue: 'my-saas',
      validate: (v) => (v && v.trim().length < 2 ? 'Use at least 2 characters' : undefined),
    }),
  )
  const slug = slugify(name)
  const directory = path.resolve(process.cwd(), slug)
  if (!isDirectoryEmpty(directory)) {
    bail(`Directory ./${slug} already exists and is not empty.`)
  }

  // 2. Database
  const dbFlag = flags.db as DbKey | undefined
  if (dbFlag && !DB_KEYS.includes(dbFlag)) bail(`Unknown database "${dbFlag}". Allowed: ${DB_KEYS.join(', ')}`)
  const db: DbKey = dbFlag ?? (flags.defaults ? 'postgres' : guard(
    await p.select<DbKey>({
      message: 'Database',
      initialValue: 'postgres',
      options: DB_KEYS.map((key) => ({ value: key, label: DB_CHOICES[key].label, hint: DB_CHOICES[key].hint })),
    }),
  ))
  const dbChoice = DB_CHOICES[db]

  // 3. Connection string
  const suggested = defaultConnectionString(dbChoice, slug)
  const connectionString =
    flags.connectionString ??
    (flags.defaults
      ? suggested
      : guard(
          await p.text({
            message: 'Connection string',
            placeholder: suggested,
            defaultValue: suggested,
            initialValue: suggested,
          }),
        ))

  // 4. Sign-in methods
  const authFlag = parseList<AuthMethod>(flags.auth, AUTH_METHODS, '--auth')
  const socialFlag = parseList<SocialProvider>(flags.social, SOCIAL_PROVIDERS, '--social')
  let authMethods: AuthMethod[]
  let social: SocialProvider[]
  if (authFlag || socialFlag || flags.defaults) {
    authMethods = authFlag ?? ['email-password', 'magic-link', 'passkey']
    social = socialFlag ?? []
  } else {
    const picked = guard(
      await p.multiselect<AuthMethod | SocialProvider>({
        message: 'Sign-in methods',
        required: true,
        initialValues: ['email-password', 'magic-link', 'passkey'],
        options: [
          { value: 'email-password', label: 'Email + password' },
          { value: 'magic-link', label: 'Magic link' },
          { value: 'passkey', label: 'Passkeys' },
          { value: 'google', label: 'Google', hint: 'needs GOOGLE_CLIENT_ID / _SECRET' },
          { value: 'github', label: 'GitHub', hint: 'needs GITHUB_CLIENT_ID / _SECRET' },
        ],
      }),
    )
    authMethods = picked.filter((v): v is AuthMethod => (AUTH_METHODS as readonly string[]).includes(v))
    social = picked.filter((v): v is SocialProvider => (SOCIAL_PROVIDERS as readonly string[]).includes(v))
    if (authMethods.length === 0) {
      p.log.warn('At least one non-social method is required for the Payload admin; adding email + password.')
      authMethods = ['email-password']
    }
  }

  // 5. Organizations
  const organizations =
    flags.organizations ??
    (flags.defaults ? true : guard(await p.confirm({ message: 'Organizations (teams)', initialValue: true })))

  // 6. Billing
  let billing: BillingMode
  if (flags.billing !== undefined) {
    if (!['organization', 'user', 'none'].includes(flags.billing)) bail(`Unknown value "${flags.billing}" for --billing. Allowed: organization, user, none`)
    billing = flags.billing as BillingMode
    if (billing === 'organization' && !organizations) bail('--billing organization requires organizations. Use --billing user or enable organizations.')
  } else if (flags.defaults) {
    billing = organizations ? 'organization' : 'user'
  } else {
    billing = guard(
      await p.select<BillingMode>({
        message: 'Billing',
        initialValue: organizations ? 'organization' : 'user',
        options: [
          ...(organizations ? [{ value: 'organization' as const, label: 'Stripe subscriptions, per organization' }] : []),
          { value: 'user' as const, label: 'Stripe subscriptions, per user' },
          { value: 'none' as const, label: 'No billing yet' },
        ],
      }),
    )
  }

  // 7. Media storage
  const storageFlag = flags.storage as StorageKey | undefined
  if (storageFlag && !STORAGE_KEYS.includes(storageFlag)) bail(`Unknown value "${storageFlag}" for --storage. Allowed: ${STORAGE_KEYS.join(', ')}`)
  const storage: StorageKey = storageFlag ?? (flags.defaults ? 'none' : guard(
    await p.select<StorageKey>({
      message: 'Media storage',
      initialValue: 'none',
      options: [
        { value: 'none', label: 'Skip for now', hint: 'uploads go to ./media on local disk; add an adapter any time' },
        ...STORAGE_ADAPTER_KEYS.map((key) => ({ value: key, label: STORAGE_CHOICES[key].label, hint: STORAGE_CHOICES[key].hint })),
      ],
    }),
  ))

  // 8. Transactional emails
  const emails =
    flags.emails ??
    (flags.defaults
      ? true
      : guard(
          await p.confirm({
            message: 'Transactional emails',
            initialValue: true,
            active: 'Editable in the admin (Transactional Emails)',
            inactive: 'React Email components in code',
          }),
        ))

  // 9. Cookie consent and legal pages
  const consent =
    flags.consent ??
    (flags.defaults
      ? true
      : guard(
          await p.confirm({
            message: 'Cookie consent and legal pages',
            initialValue: true,
            active: 'Banner, consent records and audited legal pages (Cookie Consent)',
            inactive: 'Plain legal pages, no banner',
          }),
        ))

  // 10. Scheduled and recurring actions
  const scheduler =
    flags.scheduler ??
    (flags.defaults
      ? true
      : guard(
          await p.confirm({
            message: 'Scheduled and recurring actions',
            initialValue: true,
            active: 'Trial reminders, dunning, sweeps, and a ledger in the admin (Action Scheduler)',
            inactive: 'No scheduler',
          }),
        ))

  // 11. What runs the queue. Only asked when there is a queue to run: the scheduler turns a due
  // action into a Payload job, and something outside Payload still has to say "run them now".
  const runnerFlag = flags.runner as RunnerKey | undefined
  if (runnerFlag && !RUNNER_KEYS.includes(runnerFlag)) {
    bail(`Unknown value "${flags.runner}" for --runner. Allowed: ${RUNNER_KEYS.join(', ')}`)
  }
  if (runnerFlag && !scheduler) bail('--runner needs --scheduler. Nothing runs a queue that does not exist.')
  const runner: RunnerKey = !scheduler
    ? 'later'
    : (runnerFlag ??
      (flags.defaults
        ? 'clock'
        : guard(
            await p.select<RunnerKey>({
              message: 'What runs the queue',
              initialValue: 'clock',
              options: RUNNER_KEYS.map((key) => ({
                value: key,
                label: RUNNER_CHOICES[key].label,
                hint: RUNNER_CHOICES[key].hint,
              })),
            }),
          )))

  // 12. Coding agents. AGENTS.md ships in every project; this picks the skills and MCP servers on
  // top of it. Nothing to install: the MCP servers run through npx when the agent starts them.
  const agentsFlag = parseAgents(flags.agents)
  if (agentsFlag.error) bail(agentsFlag.error)
  const agents: AgentKey[] =
    agentsFlag.agents ??
    (flags.defaults
      ? [...AGENT_KEYS]
      : guard(
          await p.multiselect<AgentKey>({
            message: 'Coding agents',
            required: false,
            initialValues: [...AGENT_KEYS],
            options: AGENT_KEYS.map((key) => ({ value: key, label: AGENT_CHOICES[key].label, hint: AGENT_CHOICES[key].hint })),
          }),
        ))

  // 13. Payload Stack Pro. Last, because it is the one question about what the product is rather
  // than how it is built. Off under --defaults: it needs a browser and a person.
  const proFlag = parsePro(flags.pro)
  if (proFlag.error) bail(proFlag.error)
  const pro: ProChoice =
    proFlag.pro ??
    (flags.defaults
      ? 'none'
      : guard(
          await p.select<ProChoice>({
            message: PRO_PROMPT,
            initialValue: 'none',
            options: [
              { value: 'none', label: 'No, just the free stack' },
              ...PRO_KEYS.map((key) => ({ value: key as ProChoice, label: PRO_CHOICES[key].label, hint: PRO_CHOICES[key].hint })),
            ],
          }),
        ))

  const packageManager = flags.packageManager ?? (await detectPackageManager())

  const options: ProjectOptions = {
    name,
    slug,
    directory,
    db,
    connectionString,
    authMethods,
    social,
    organizations,
    billing,
    storage,
    emails,
    consent,
    scheduler,
    runner,
    agents,
    pro,
    packageManager,
    install: flags.install,
    git: flags.git,
  }

  if (flags.dryRun) {
    p.note(JSON.stringify(options, null, 2), 'Dry run: nothing written')
    p.outro('Done.')
    return
  }

  // 10. Template
  const s = p.spinner()
  s.start(flags.localTemplate ? 'Copying local template' : 'Downloading template')
  try {
    if (flags.localTemplate) await copyLocalTemplate({ from: flags.localTemplate, dest: directory })
    else await downloadTemplate({ dest: directory, branch: flags.branch })
    await configureProject(options)
    s.stop('Project files written')
  } catch (error) {
    s.stop('Failed')
    bail(error instanceof Error ? error.message : String(error))
  }

  // Pro vertical: before dependencies and git, so one install covers its packages and it is part
  // of the initial commit.
  const proInstalled = pro !== 'none' ? await installProVertical(pro, directory) : false

  // 11. Install
  if (options.install) {
    const s2 = p.spinner()
    s2.start(`Installing dependencies with ${packageManager}`)
    try {
      await execa(installCommand(packageManager).split(' ')[0]!, installCommand(packageManager).split(' ').slice(1), {
        cwd: directory,
        env: { ...process.env, CI: 'true' },
      })
      s2.stop(`Installed dependencies with ${packageManager}`)
      await generateArtifacts(directory, packageManager, slug)
    } catch (error) {
      s2.stop('Dependency installation failed')
      p.log.warn(`Run ${pc.cyan(installCommand(packageManager))} inside ./${slug} to retry.\n${error instanceof Error ? error.message.split('\n')[0] : ''}`)
    }
  }

  // 12. Git
  if (options.git && !existsSync(path.join(directory, '.git'))) {
    try {
      await execa('git', ['init', '-b', 'main'], { cwd: directory })
      await execa('git', ['add', '-A'], { cwd: directory })
      await execa('git', ['-c', 'user.name=create-payload-stack', '-c', 'user.email=cli@payloadstack.com', 'commit', '-q', '-m', 'feat: initial commit from create-payload-stack'], { cwd: directory })
    } catch {
      p.log.warn('Could not initialize a git repository. Run git init yourself.')
    }
  }

  const steps = [
    `cd ${slug}`,
    ...(options.install ? [] : [installCommand(packageManager)]),
    ...(db === 'sqlite' ? [] : ['# start your database, then check DATABASE_URL in .env']),
    ...(social.length ? [`# add ${social.map((sp) => `${sp.toUpperCase()}_CLIENT_ID / _SECRET`).join(' and ')} to .env`] : []),
    ...(billing !== 'none' ? ['# add STRIPE_SECRET_KEY, STRIPE_WEBHOOK_SECRET and NEXT_PUBLIC_STRIPE_PRICE_* to .env when you are ready for billing'] : []),
    ...(storage !== 'none' ? [`# add ${listWords(STORAGE_CHOICES[storage].envVars)} to .env to store uploads in ${STORAGE_CHOICES[storage].label} (local disk until then)`] : []),
    runCommand(packageManager, 'dev'),
    'open http://localhost:3000/admin',
    ...(emails ? ['# email copy is under Emails in the admin; the design is src/emails/template.tsx'] : []),
    ...(consent
      ? [
          '# the seeded legal pages are templates, not policy: the homepage shows the six steps in development',
          `# ${CONSENT_DOCS}`,
        ]
      : []),
    ...(scheduler
      ? ['# scheduled actions are under System -> Scheduled Actions in the admin', ...RUNNER_CHOICES[runner].next()]
      : []),
    ...(proInstalled && pro === 'ai-chat'
      ? [
          '# AI chat: sign up, then you land on http://localhost:3000/chat',
          '# set ANTHROPIC_API_KEY, OPENAI_API_KEY or AI_GATEWAY_API_KEY in .env for a real model (development uses a mock model until then)',
          `# ${PRO_DOCS}/ai-chat`,
        ]
      : []),
    ...(pro !== 'none' && !proInstalled ? [`# add the Pro vertical later: ${proRetryCommand(pro)}`] : []),
    ...(agents.length
      ? [
          `# agents: AGENTS.md and the stack-* skills are set up for ${listWords(agents.map((key) => AGENT_CHOICES[key].label))}`,
          `# agents finish with ${runCommand(packageManager, 'verify')} (typecheck, lint, unit tests)`,
        ]
      : []),
  ]
  p.note(steps.join('\n'), 'Done. Next steps:')
  p.outro(`Docs: ${pc.underline(DOCS)}`)
}

/**
 * The template ships `importMap.js` and `payload-types.ts` generated for its own checkout: every
 * optional plugin on, organizations on. Once the variants are applied those files describe a
 * different project, so the admin logs missing components (the Cookie Consent dashboard widget,
 * for one) and the types still list collections the project no longer has. Regenerate both from
 * the configured project. Neither command needs the database to be running.
 *
 * Never throws: a failure here leaves a working project with stale generated files, so it is a
 * warning with the command to run, not a failed scaffold.
 */
async function generateArtifacts(directory: string, packageManager: PackageManager, slug: string) {
  const s = p.spinner()
  s.start('Generating the admin import map and Payload types')
  const failed: string[] = []
  for (const script of ['generate:importmap', 'generate:types']) {
    const [bin, ...args] = runCommand(packageManager, script).split(' ')
    try {
      await execa(bin!, args, { cwd: directory, env: { ...process.env, CI: 'true' } })
    } catch {
      failed.push(runCommand(packageManager, script))
    }
  }
  if (failed.length === 0) {
    s.stop('Generated the admin import map and Payload types')
    return
  }
  s.stop('Could not generate every file')
  p.log.warn(`Run ${failed.map((c) => pc.cyan(c)).join(' and ')} inside ./${slug} before the first build.`)
}
