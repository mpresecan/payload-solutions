import type { MetadataRoute } from 'next'
import { brands } from '@payload-solutions/brand'

export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: '/', disallow: ['/admin', '/api', '/auth', '/dashboard', '/onboarding', '/pro/connect'] }],
    sitemap: `${brands.solutions.url}/sitemap.xml`,
  }
}
