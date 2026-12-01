import { withPayload } from '@payloadcms/next/withPayload'
import { withSentryConfig } from '@sentry/nextjs'
import { createMDX } from 'fumadocs-mdx/next'
import type { NextConfig } from 'next'

const nextConfig: NextConfig = {
  reactStrictMode: true,
  transpilePackages: ['@payload-solutions/brand'],
  poweredByHeader: false,
  images: {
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

const config = withMDX(withPayload(nextConfig, { devBundleServerPackages: false }))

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
