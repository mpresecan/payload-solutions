import { type NextRequest, NextResponse } from 'next/server'

import { PATHNAME_HEADER } from '@/lib/paths'

/**
 * Tells the (app) layout which page was asked for, so a signed-out visitor comes back to it after
 * signing in. A layout cannot read its own URL, and without this every link into the account area
 * ("Get your free licence" included) ended on the dashboard home.
 */
export function proxy(request: NextRequest) {
  const headers = new Headers(request.headers)
  headers.set(PATHNAME_HEADER, request.nextUrl.pathname + request.nextUrl.search)
  return NextResponse.next({ request: { headers } })
}

export const config = { matcher: ['/dashboard/:path*', '/onboarding/:path*'] }
