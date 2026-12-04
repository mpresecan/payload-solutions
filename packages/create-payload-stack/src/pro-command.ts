import pc from 'picocolors'

import { KEY_ENV, ProError, baseUrl, forgetKey, getKey, listVerticals, runVertical, signIn } from './pro-client'

/**
 * `create-payload-stack pro <command>`: Payload Stack Pro for a project that already exists.
 * The scaffold's own last question covers new projects.
 */
export const PRO_HELP = `
  ${pc.bold('create-payload-stack pro')}
  Payload Stack Pro verticals for an existing Payload Stack project.

  ${pc.bold('Usage')}
    $ npx create-payload-stack@latest pro <command>

  ${pc.bold('Commands')}
    add <vertical> [folder]      Install a vertical (folder defaults to the current one)
    remove <vertical> [folder]   Reverse an install
    list                         Show the verticals your licence can install
    login                        Sign this machine in through your browser
    logout                       Forget the saved licence key

  ${pc.bold('Options')}
        --dry-run                 add: print every change, write nothing
        --allow-dirty             add, remove: skip the clean-working-tree check

  The licence is free during the alpha and beta. In CI, set ${KEY_ENV} instead of signing in.
  Docs: https://payload.solutions/docs/payload-stack-pro
`

function printCode({ userCode, url, opened }: { userCode: string; url: string; opened: boolean }) {
  console.log('')
  console.log(`  Your code: ${pc.bold(userCode)}`)
  console.log(opened ? '  Your browser is opening. If it does not, go to:' : '  Open this link in a browser:')
  console.log(`  ${pc.underline(url)}`)
  console.log('')
  console.log('  Waiting for you to approve in the browser...')
}

/** A key that works, signing in through the browser when there is none or it stopped working. */
async function ensureKey(): Promise<string> {
  const saved = getKey()
  if (saved) {
    try {
      await listVerticals(saved)
      return saved
    } catch (error) {
      if (!(error instanceof ProError) || error.code !== 'invalid_licence') throw error
      if (process.env[KEY_ENV]) {
        throw new ProError('invalid_licence', `The key in ${KEY_ENV} was not accepted. Copy the current one from ${baseUrl()}/dashboard/license.`)
      }
      console.log('  The saved licence key no longer works. Signing in again.')
    }
  }
  const key = await signIn({ onCode: printCode })
  console.log('  Signed in.\n')
  return key
}

/** Runs a `pro` subcommand and returns the process exit code. */
export async function runProCommand(argv: string[]): Promise<number> {
  const flags = new Set(argv.filter((arg) => arg.startsWith('-')))
  const [command, ...rest] = argv.filter((arg) => !arg.startsWith('-'))

  if (!command || flags.has('-h') || flags.has('--help')) {
    console.log(PRO_HELP)
    return 0
  }

  try {
    switch (command) {
      case 'login':
        await signIn({ onCode: printCode })
        console.log('  Signed in. The licence key is saved for this machine.')
        return 0
      case 'logout':
        console.log(forgetKey() ? '  The saved licence key is forgotten.' : '  There was no saved key.')
        return 0
      case 'list': {
        const { plan, verticals } = await listVerticals(await ensureKey())
        console.log(`\n  Licence: ${plan}\n`)
        for (const v of verticals) console.log(`  ${v.name.padEnd(14)} ${v.available ? 'available' : 'planned  '}  ${v.label}`)
        console.log('')
        return 0
      }
      case 'add':
      case 'remove': {
        const [vertical, folder = '.'] = rest
        if (!vertical) throw new ProError('usage', `Which vertical? Try: create-payload-stack pro ${command} ai-chat`)
        const key = await ensureKey()
        if (command === 'add') {
          const { verticals } = await listVerticals(key)
          const known = verticals.find((v) => v.name === vertical)
          if (!known) throw new ProError('usage', `There is no vertical called "${vertical}". Run: create-payload-stack pro list`)
          if (!known.available) throw new ProError('usage', `${known.label} is planned but not released yet.`)
        }
        return await runVertical({
          action: command,
          vertical,
          projectDir: folder,
          key,
          dryRun: flags.has('--dry-run'),
          allowDirty: flags.has('--allow-dirty'),
        })
      }
      default:
        console.log(PRO_HELP)
        return 1
    }
  } catch (error) {
    console.error(pc.red(`\n  ${error instanceof Error ? error.message : String(error)}\n`))
    if (error instanceof ProError && error.code === 'no_licence') console.error(`  See ${baseUrl()}/dashboard/license\n`)
    return 1
  }
}
