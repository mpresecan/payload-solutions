import { NextResponse } from 'next/server'

import { pollCliRequest } from '@/lib/pro-licence'

/**
 * Step 3 of the terminal sign-in: the CLI asks whether the browser has approved yet. The licence
 * key is returned exactly once; after that the device code is spent.
 */
export async function POST(request: Request) {
  const body = (await request.json().catch(() => ({}))) as { device_code?: unknown }
  const deviceCode = typeof body.device_code === 'string' ? body.device_code : ''
  const result = await pollCliRequest(deviceCode)
  const headers = { 'cache-control': 'no-store' }

  switch (result.state) {
    case 'approved':
      return NextResponse.json({ status: 'approved', key: result.key, plan: result.plan }, { headers })
    case 'pending':
      return NextResponse.json({ status: 'pending' }, { status: 202, headers })
    case 'no-licence':
      return NextResponse.json({ status: 'no_licence' }, { status: 403, headers })
    default:
      return NextResponse.json({ status: 'expired' }, { status: 410, headers })
  }
}
