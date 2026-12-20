import { execSync } from 'node:child_process'

import { withPayload } from '@payloadcms/next/withPayload'
import { withSentryConfig } from '@sentry/nextjs'
import { createMDX } from 'fumadocs-mdx/next'
import type { NextConfig } from 'next'

/**
 * Whether git can date the docs. Vercel clones shallowly unless VERCEL_DEEP_CLONE=true is set on
 * the project, and on a shallow clone every older file appears to have changed in the oldest
 * commit fetched. The sitemap and the structured data only publish dates when this is true.
 */
function hasFullGitHistory() {
  try {
    return execSync('git rev-parse --is-shallow-repository', { encoding: 'utf8' }).trim() === 'false'
  } catch {
    return false
  }
}

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@payload-solutions/brand'],
  poweredByHeader: false,
  env: { DOCS_DATES_TRUSTED: hasFullGitHistory() ? '1' : '' },
  // The same baseline as payloadstack.com. No CSP yet, for the reasons given there.
  async headers() {
    return [
      {
        source: '/:path*',
        headers: [
          { key: 'X-Content-Type-Options', value: 'nosniff' },
          { key: 'Referrer-Policy', value: 'strict-origin-when-cross-origin' },
          // SAMEORIGIN rather than DENY: Payload's live preview frames the site from /admin.
          { key: 'X-Frame-Options', value: 'SAMEORIGIN' },
          { key: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), browsing-topics=()' },
        ],
      },
      // Decorative textures that never change under the same name; without this every visit
      // asked for them again.
      {
        source: '/:file(crt.gif|noise.png)',
        headers: [{ key: 'Cache-Control', value: 'public, max-age=604800, stale-while-revalidate=2592000' }],
      },
    ]
  },
  // Docs as Markdown: /docs/<page>.md, or the page's own URL for a client that asks for
  // text/markdown, as coding agents do. Rendered by src/app/(frontend)/llms.mdx.
  async rewrites() {
    const markdown = [{ type: 'header' as const, key: 'accept', value: '(.*)text/markdown(.*)' }]
    return {
      beforeFiles: [
        { source: '/docs.md', destination: '/llms.mdx/docs' },
        { source: '/docs/:path*.md', destination: '/llms.mdx/docs/:path*' },
        { source: '/docs', has: markdown, destination: '/llms.mdx/docs' },
        { source: '/docs/:path*', has: markdown, destination: '/llms.mdx/docs/:path*' },
      ],
      afterFiles: [],
      fallback: [],
    }
  },
  images: {
    formats: ['image/avif', 'image/webp'],
    // Media from the CMS, and the admin screenshots the docs embed (public/images/docs).
    localPatterns: [{ pathname: '/api/media/file/**' }, { pathname: '/images/**' }],
    // Media served straight from R2 when R2_PUBLIC_URL is set (see payload.config.ts).
    remotePatterns: process.env.R2_PUBLIC_URL ? [new URL(`${process.env.R2_PUBLIC_URL.replace(/\/+$/, '')}/**`)] : [],
  },
  webpack: (webpackConfig) => {
    webpackConfig.resolve.extensionAlias = {
      '.cjs': ['.cts', '.cjs'],
      '.js': ['.ts', '.tsx', '.js', '.jsx'],
      '.mjs': ['.mts', '.mjs'],
    }
    return webpackConfig
  },
}

const withMDX = createMDX({
  // Turbopack matches rule globs against the path relative to the workspace root (the monorepo),
  // so the pattern has to be root-agnostic.
  macro: { include: ['**/src/lib/source.ts'] },
})

/**
 * withPayload asks every visitor's browser for the colour-scheme client hint through Critical-CH,
 * which makes Chrome fetch the first page of a visit twice. Only the admin reads the hint, so the
 * rule is narrowed to it.
 */
const scopeClientHints = (config: NextConfig): NextConfig => ({
  ...config,
  headers: async () =>
    ((await config.headers?.()) ?? []).map((rule) =>
      rule.headers.some((header) => header.key === 'Critical-CH') ? { ...rule, source: '/admin/:path*' } : rule,
    ),
})

const config = withMDX(scopeClientHints(withPayload(nextConfig, { devBundleServerPackages: false })))

/**
 * Error monitoring (Payload Stack observability). Source maps and client instrumentation are a
 * build-time concern: without the Sentry project coordinates the wrapper is skipped entirely and
 * the build is untouched. Reporting itself only needs SENTRY_DSN (src/instrumentation.ts).
 */
const withObservability = (nextConfig: NextConfig): NextConfig =>
  process.env.SENTRY_ORG && process.env.SENTRY_PROJECT
    ? withSentryConfig(nextConfig, {
        org: process.env.SENTRY_ORG,
        project: process.env.SENTRY_PROJECT,
        authToken: process.env.SENTRY_AUTH_TOKEN,
        silent: !process.env.CI,
        widenClientFileUpload: true,
        // Serves the browser SDK's requests from the site's own origin, so ad blockers stop eating them.
        tunnelRoute: '/monitoring',
        disableLogger: true,
      })
    : nextConfig

export default withObservability(config)
