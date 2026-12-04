import * as p from '@clack/prompts'
import pc from 'picocolors'

import * as pro from './pro-client'

/**
 * Payload Stack Pro: the optional last step. A vertical is a finished product (AI chat, ...)
 * installed on top of the scaffold. The code is licensed, so this step signs the terminal in on
 * payload.solutions through the browser, where the licence is claimed, then downloads the vertical
 * and runs its installer against the new project.
 *
 * Everything that talks to payload.solutions lives in pro-client.ts; pro-command.ts is the same
 * thing for projects that already exist (`create-payload-stack pro add <vertical>`).
 */
export const PRO_CHOICES = {
  'ai-chat': {
    label: 'AI chat app',
    hint: 'streaming chat, history, artifacts, usage metered against your plans',
  },
} as const

export type ProKey = keyof typeof PRO_CHOICES
export const PRO_KEYS = Object.keys(PRO_CHOICES) as ProKey[]
export type ProChoice = ProKey | 'none'

/** The last question of the scaffold. */
export const PRO_PROMPT = 'Add a Payload Stack Pro vertical? (free during the alpha)'

export const PRO_DOCS = 'https://payload.solutions/docs/payload-stack-pro'

export function parsePro(value: string | undefined): { pro?: ProChoice; error?: string } {
  if (value === undefined) return {}
  const key = value.trim().toLowerCase()
  if (key === 'none') return { pro: 'none' }
  if ((PRO_KEYS as string[]).includes(key)) return { pro: key as ProKey }
  return { error: `Unknown Pro vertical "${value}". Use one of: ${[...PRO_KEYS, 'none'].join(', ')}` }
}

/** What to tell someone when the Pro step did not finish: the project is fine, the vertical can be added later. */
export function proRetryCommand(vertical: ProKey): string {
  return `npx create-payload-stack@latest pro add ${vertical}`
}

/**
 * Signs in (unless this machine already has a working key), then installs the vertical into
 * `directory`. Returns true when the vertical is installed. Never throws: a failed Pro step
 * leaves a complete free project and a command to retry with.
 */
export async function installProVertical(vertical: ProKey, directory: string): Promise<boolean> {
  const label = PRO_CHOICES[vertical].label
  try {

    let key = pro.getKey()
    if (key) {
      try {
        await pro.listVerticals(key)
      } catch (error) {
        if (error instanceof pro.ProError && error.code === 'invalid_licence') key = null
        else throw error
      }
    }

    if (!key) {
      const s = p.spinner()
      key = await pro.signIn({
        onCode: ({ userCode, url, opened }) => {
          p.note(
            [
              `${pc.dim('Code')}  ${pc.bold(userCode)}`,
              '',
              opened ? 'Your browser is opening payload.solutions. If it does not, open:' : 'Open this link in a browser:',
              pc.underline(url),
              '',
              'Sign in with GitHub and approve. The licence is free during the alpha and beta.',
            ].join('\n'),
            'Payload Stack Pro: connect this terminal',
          )
          s.start('Waiting for you to approve in the browser')
        },
      })
      s.stop('Signed in to Payload Stack Pro')
    }

    p.log.step(`Installing ${label}`)
    // No git repository yet: the vertical becomes part of the initial commit.
    const code = await pro.runVertical({ vertical, projectDir: directory, key, allowDirty: true })
    if (code !== 0) {
      p.log.warn(`${label} was not installed. The project itself is complete. Retry inside it with ${pc.cyan(proRetryCommand(vertical))}`)
      return false
    }
    p.log.success(`${label} installed`)
    return true
  } catch (error) {
    p.log.warn(
      `${label} was not installed: ${error instanceof Error ? error.message : String(error)}\nThe project itself is complete. Retry inside it with ${pc.cyan(proRetryCommand(vertical))}`,
    )
    return false
  }
}
