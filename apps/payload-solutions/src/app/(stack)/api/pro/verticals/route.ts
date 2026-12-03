import { NextResponse } from 'next/server'

import { PRO_AVAILABLE, PRO_VERTICALS } from '@/lib/pro'
import { checkKey, keyFromRequest, keyRefusal } from '@/lib/pro-licence'

/** What a licence can install. Also how the CLI checks that a saved key still works. */
export async function GET(request: Request) {
  const check = await checkKey(keyFromRequest(request))
  if (!check.ok) return keyRefusal(check)
  const { licence } = check

  return NextResponse.json(
    {
      plan: licence.plan,
      verticals: PRO_VERTICALS.map((v) => ({
        name: v.value,
        label: v.label,
        summary: v.summary,
        available: PRO_AVAILABLE.includes(v.value),
      })),
    },
    { headers: { 'cache-control': 'no-store' } },
  )
}
