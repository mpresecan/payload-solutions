import type { MetadataRoute } from 'next'
import { brands } from '@payload-solutions/brand'

import { listCaseStudies } from '@/lib/case-studies'
import { getPayloadClient } from '@/lib/payload'
import { source } from '@/lib/source'

/**
 * Rendered per request. With `revalidate` the file was served from the build for as long as the
 * deployment lived, so a case study or legal page published in the admin stayed out of it until
 * the next deploy. Crawlers ask for it a few times a day; two small queries are the right price.
 */
export const dynamic = 'force-dynamic'

/**
 * Every URL uses the apex host (brands.solutions.url), matching robots.txt and the canonicals.
 * `lastModified` is only ever a real date: git's for the docs, and only when the build had the
 * full history to read it from (DOCS_DATES_TRUSTED, next.config.ts); the document's own
 * updatedAt for CMS pages. Stamping pages with the build time teaches Google to ignore the
 * field. changeFrequency and priority are left out because Google ignores them.
 */
export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = brands.solutions.url

  const docs: MetadataRoute.Sitemap = source.getPages().map((page) => ({
    url: `${base}${page.url}`,
    lastModified: process.env.DOCS_DATES_TRUSTED ? page.data.lastModified : undefined,
  }))

  const caseStudies: MetadataRoute.Sitemap = (await listCaseStudies()).map((study) => ({
    url: `${base}/case-studies/${study.slug}`,
    lastModified: study.updatedAt,
  }))

  return [
    { url: base },
    { url: `${base}/pro` },
    { url: `${base}/case-studies` },
    ...caseStudies,
    ...docs,
    ...(await getLegalEntries({ base })),
  ]
}

async function getLegalEntries({ base }: { base: string }): Promise<MetadataRoute.Sitemap> {
  try {
    const payload = await getPayloadClient()
    const { docs } = await payload.find({
      collection: 'legal-pages',
      limit: 50,
      depth: 0,
      overrideAccess: false,
      select: { slug: true, updatedAt: true },
    })

    return docs.map((doc) => ({ url: `${base}/legal/${doc.slug}`, lastModified: doc.updatedAt }))
  } catch (error) {
    // A database hiccup must not take the whole sitemap down with it.
    console.error('sitemap: legal pages left out', error)
    return []
  }
}
