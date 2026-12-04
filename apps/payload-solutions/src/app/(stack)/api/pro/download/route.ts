import { NextResponse } from 'next/server'

import { env } from '@/lib/env'
import { checkKey, keyFromRequest, keyRefusal } from '@/lib/pro-licence'

/**
 * The Pro code, for a valid licence key: the private repository as a gzipped tarball (the
 * installer and every vertical; the CLI unpacks it and runs the installer it contains).
 *
 * The site holds a read-only token for the repository and streams GitHub's tarball through, so
 * buyers never need access to the repository itself and there is no second copy to keep in sync.
 */
export async function GET(request: Request) {
  const check = await checkKey(keyFromRequest(request))
  if (!check.ok) return keyRefusal(check)

  const source = env.PRO_TARBALL_URL ?? `https://api.github.com/repos/${env.PRO_REPO}/tarball/${encodeURIComponent(env.PRO_REPO_REF)}`
  if (!env.PRO_TARBALL_URL && !env.PRO_REPO_TOKEN) {
    return NextResponse.json({ error: 'downloads_not_configured' }, { status: 503 })
  }

  const upstream = await fetch(source, {
    headers: {
      accept: 'application/vnd.github+json',
      'user-agent': 'payload.solutions',
      ...(env.PRO_REPO_TOKEN ? { authorization: `Bearer ${env.PRO_REPO_TOKEN}` } : {}),
    },
    redirect: 'follow',
    cache: 'no-store',
  })
  if (!upstream.ok || !upstream.body) {
    console.error(`[pro] tarball fetch failed: ${upstream.status} from ${new URL(source).host}`)
    return NextResponse.json({ error: 'download_unavailable' }, { status: 502 })
  }

  return new Response(upstream.body, {
    headers: {
      'content-type': 'application/gzip',
      'content-disposition': 'attachment; filename="payload-stack-pro.tar.gz"',
      'cache-control': 'private, no-store',
    },
  })
}
