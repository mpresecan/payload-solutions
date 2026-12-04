/**
 * The client side of Payload Stack Pro: sign a terminal in through the browser, download the Pro
 * code with the licence key, and run the installer that comes with it.
 *
 * create-payload-stack is public and holds no Pro code. The installer and the verticals arrive in
 * the download, so the two can never be out of step with each other.
 *
 * Uses Node's fetch and the system `tar` (present on macOS, Linux and Windows 10+).
 */
import { spawn, spawnSync } from 'node:child_process'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs'
import os from 'node:os'
import path from 'node:path'

export const DEFAULT_URL = 'https://payload.solutions'
export const KEY_ENV = 'PAYLOAD_STACK_PRO_KEY'
export const URL_ENV = 'PAYLOAD_STACK_PRO_URL'

export type ProErrorCode = 'network' | 'server' | 'invalid_licence' | 'no_licence' | 'expired' | 'aborted' | 'unavailable' | 'unpack' | 'usage'

export class ProError extends Error {
  code: ProErrorCode
  constructor(code: ProErrorCode, message: string) {
    super(message)
    this.name = 'ProError'
    this.code = code
  }
}

export interface ProVerticalInfo {
  name: string
  label: string
  summary: string
  available: boolean
}

export function baseUrl() {
  return (process.env[URL_ENV] || DEFAULT_URL).replace(/\/+$/, '')
}

// ---- Where the key is kept ----------------------------------------------------------------------

export function configFile() {
  const root =
    process.env.PAYLOAD_STACK_PRO_CONFIG_DIR ||
    (process.platform === 'win32'
      ? path.join(process.env.APPDATA || path.join(os.homedir(), 'AppData', 'Roaming'), 'payload-stack-pro')
      : path.join(process.env.XDG_CONFIG_HOME || path.join(os.homedir(), '.config'), 'payload-stack-pro'))
  return path.join(root, 'config.json')
}

function readConfig(): { keys?: Record<string, string> } {
  try {
    return JSON.parse(readFileSync(configFile(), 'utf8'))
  } catch {
    return {}
  }
}

/** The key for this site, from the environment first (CI), then from `login`. */
export function getKey(): string | null {
  const fromEnv = process.env[KEY_ENV]
  if (fromEnv) return fromEnv.trim()
  return readConfig().keys?.[baseUrl()] ?? null
}

export function saveKey(key: string) {
  const file = configFile()
  const config = readConfig()
  config.keys = { ...config.keys, [baseUrl()]: key }
  mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
  writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 })
}

export function forgetKey() {
  const file = configFile()
  if (!existsSync(file)) return false
  const config = readConfig()
  if (!config.keys?.[baseUrl()]) return false
  delete config.keys[baseUrl()]
  writeFileSync(file, `${JSON.stringify(config, null, 2)}\n`, { mode: 0o600 })
  return true
}

// ---- Talking to the site ------------------------------------------------------------------------

async function request(pathname: string, { method = 'GET', key, body }: { method?: string; key?: string; body?: unknown } = {}) {
  let response: Response
  try {
    response = await fetch(`${baseUrl()}${pathname}`, {
      method,
      headers: {
        ...(key ? { authorization: `Bearer ${key}` } : {}),
        ...(body ? { 'content-type': 'application/json' } : {}),
        'user-agent': 'create-payload-stack',
      },
      body: body ? JSON.stringify(body) : undefined,
    })
  } catch (error) {
    throw new ProError('network', `Could not reach ${baseUrl()}: ${error instanceof Error ? error.message : error}`)
  }
  return response
}

/**
 * What the licence can install. Throws ProError('invalid_licence') when the key is not accepted,
 * which is also how a saved key is checked.
 */
export async function listVerticals(key: string): Promise<{ plan: string; verticals: ProVerticalInfo[] }> {
  const response = await request('/api/pro/verticals', { key })
  if (response.status === 401) throw new ProError('invalid_licence', 'The licence key was not accepted.')
  if (response.status === 403) throw new ProError('no_licence', 'Your Payload Stack Pro licence has ended. See your licence page for details.')
  if (!response.ok) throw new ProError('server', `${baseUrl()} answered ${response.status}.`)
  return (await response.json()) as { plan: string; verticals: ProVerticalInfo[] }
}

/** Opens a URL in the default browser. Returns false when there is no way to (SSH, CI). */
export function openBrowser(url: string): boolean {
  if (process.env.CI || process.env.SSH_CONNECTION) return false
  const [command, args]: [string, string[]] =
    process.platform === 'darwin'
      ? ['open', [url]]
      : process.platform === 'win32'
        ? ['cmd', ['/c', 'start', '', url.replace(/&/g, '^&')]]
        : ['xdg-open', [url]]
  try {
    const child = spawn(command, args, { stdio: 'ignore', detached: true })
    child.on('error', () => undefined)
    child.unref()
    return true
  } catch {
    return false
  }
}

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms))

/**
 * Signs this terminal in through the browser and returns the licence key (also saved, unless
 * `save` is false).
 *
 * `onCode({ userCode, url, opened })` is called once so the caller can print the code and the
 * link in its own style; the function then waits until the browser approves or the code expires.
 */
export async function signIn({
  onCode,
  save = true,
  open = true,
  signal,
}: {
  onCode?: (info: { userCode: string; url: string; opened: boolean }) => void
  save?: boolean
  open?: boolean
  signal?: AbortSignal
} = {}): Promise<string> {
  const started = await request('/api/pro/cli/start', { method: 'POST', body: { client: os.hostname() } })
  if (!started.ok) throw new ProError('server', `${baseUrl()} answered ${started.status} when starting the sign-in.`)
  const { device_code: deviceCode, user_code: userCode, verification_url: url, expires_in: expiresIn, interval } = (await started.json()) as {
    device_code: string
    user_code: string
    verification_url: string
    expires_in: number
    interval?: number
  }

  const opened = open ? openBrowser(url) : false
  onCode?.({ userCode, url, opened })

  const deadline = Date.now() + expiresIn * 1000
  while (Date.now() < deadline) {
    if (signal?.aborted) throw new ProError('aborted', 'Sign-in cancelled.')
    await sleep((interval || 3) * 1000)
    const polled = await request('/api/pro/cli/poll', { method: 'POST', body: { device_code: deviceCode } })
    if (polled.status === 202) continue
    if (polled.status === 200) {
      const { key } = (await polled.json()) as { key: string }
      if (save) saveKey(key)
      return key
    }
    if (polled.status === 403) throw new ProError('no_licence', 'This account has no active Payload Stack Pro licence.')
    if (polled.status === 410) break
    if (polled.status >= 500) continue
    throw new ProError('server', `${baseUrl()} answered ${polled.status} while waiting for approval.`)
  }
  throw new ProError('expired', 'The sign-in code expired before it was approved. Run the command again.')
}

/** Downloads the Pro code into a fresh temporary folder and returns its path. */
export async function download(key: string): Promise<string> {
  const response = await request('/api/pro/download', { key })
  if (response.status === 401) throw new ProError('invalid_licence', 'The licence key was not accepted.')
  if (response.status === 403) throw new ProError('no_licence', 'Your Payload Stack Pro licence has ended. See your licence page for details.')
  if (response.status === 503) throw new ProError('unavailable', 'Downloads are not switched on yet. Try again later.')
  if (!response.ok) throw new ProError('server', `The download failed (${response.status}).`)

  const directory = mkdtempSync(path.join(os.tmpdir(), 'payload-stack-pro-'))
  const archive = path.join(directory, 'pro.tar.gz')
  writeFileSync(archive, Buffer.from(await response.arrayBuffer()))

  const target = path.join(directory, 'pro')
  mkdirSync(target)
  // GitHub tarballs wrap everything in one folder named after the commit; drop it.
  const untar = spawnSync('tar', ['-xzf', archive, '-C', target, '--strip-components=1'], { stdio: 'pipe' })
  if (untar.status !== 0) {
    rmSync(directory, { recursive: true, force: true })
    throw new ProError('unpack', `Could not unpack the download: ${untar.stderr?.toString().trim() || 'tar failed'}`)
  }
  rmSync(archive, { force: true })
  if (!existsSync(path.join(target, 'bin', 'add.mjs'))) {
    rmSync(directory, { recursive: true, force: true })
    throw new ProError('unpack', 'The download does not contain the installer.')
  }
  return target
}

function runInstaller(script: string, args: string[], stdio: 'inherit' | 'pipe' | 'ignore' = 'inherit') {
  const result = spawnSync(process.execPath, [script, ...args], { stdio })
  return result.status ?? 1
}

/**
 * Downloads and installs (or removes) a vertical. Returns the installer's exit code; the
 * installer prints its own report unless `stdio` says otherwise.
 */
export async function runVertical({
  action = 'add',
  vertical,
  projectDir,
  key,
  dryRun = false,
  allowDirty = false,
  stdio,
}: {
  action?: 'add' | 'remove'
  vertical: string
  projectDir: string
  key: string
  dryRun?: boolean
  allowDirty?: boolean
  stdio?: 'inherit' | 'pipe' | 'ignore'
}): Promise<number> {
  const source = await download(key)
  try {
    const args = [vertical, path.resolve(projectDir)]
    if (dryRun) args.push('--dry-run')
    if (allowDirty) args.push('--allow-dirty')
    return runInstaller(path.join(source, 'bin', action === 'remove' ? 'remove.mjs' : 'add.mjs'), args, stdio)
  } finally {
    rmSync(path.dirname(source), { recursive: true, force: true })
  }
}
