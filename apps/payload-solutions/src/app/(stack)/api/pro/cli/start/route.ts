import { NextResponse } from 'next/server'

import { paths } from '@/lib/paths'
import { startCliRequest } from '@/lib/pro-licence'
import stack from '@/stack.config'

/**
 * Step 1 of the terminal sign-in. The CLI calls this with no credentials, shows the user code,
 * opens `verification_url` in the browser and starts polling /api/pro/cli/poll.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { client?: unknown }
  const client = typeof body.client === 'string' ? body.client : undefined
  const { deviceCode, userCode, expiresIn } = await startCliRequest(client)

  return NextResponse.json(
    {
      device_code: deviceCode,
      user_code: userCode,
      verification_url: `${stack.url}${paths.proConnect}?code=${encodeURIComponent(userCode)}`,
      expires_in: expiresIn,
      interval: 3,
    },
    { headers: { 'cache-control': 'no-store' } },
  )
}
