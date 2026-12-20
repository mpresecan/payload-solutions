import type { MetadataRoute } from 'next'
import { brands } from '@payload-solutions/brand'

/**
 * Only the back office and the JSON API are closed. The account area (/auth, /dashboard,
 * /onboarding, /pro/connect) is open to crawlers on purpose: it answers with a redirect to
 * sign-in, and sign-in says noindex. Google can only obey a noindex it is allowed to fetch;
 * blocked here, the header's link to /dashboard was reported as "Blocked by robots.txt" and the
 * bare URL could still have been indexed.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: '*', allow: ['/', '/api/media/file/'], disallow: ['/admin', '/api/'] }],
    sitemap: `${brands.solutions.url}/sitemap.xml`,
  }
}
