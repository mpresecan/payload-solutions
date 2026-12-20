import { accentForSlug, brands } from '@payload-solutions/brand'

import { clampOgText, renderOgCard } from '../../og-card'
import { docsSection } from '@/lib/docs-section'
import { source } from '@/lib/source'

const brand = brands.solutions

/**
 * The docs Open Graph images, one per page: /docs-og/<page slug>/image.png, linked from each
 * page's `openGraph.images` in docs/[[...slug]]/page.tsx.
 *
 * It has to be a route rather than an `opengraph-image` file in the docs segment: that file
 * would resolve to /docs/<slug>/opengraph-image, which appends a static segment after a
 * catch-all, and Turbopack rejects the route tree outright ("catch all segment must be the
 * last segment modifying the path"). The trailing `image.png` is what keeps this route's own
 * catch-all last, and gives the URL a sane extension for the crawlers.
 */

export function generateStaticParams() {
  return source
    .generateParams()
    .map((params) => ({ ...params, slug: [...params.slug, 'image.png'] }))
}

export async function GET(_request: Request, { params }: { params: Promise<{ slug: string[] }> }) {
  const { slug } = await params
  // Drop the trailing `image.png` to get back to the page this card is for.
  const page = source.getPage(slug.slice(0, -1))
  if (!page) return new Response('Not found', { status: 404 })

  // The same function DocsBrandSync uses for the live page, so the card cannot drift from
  // the accent a visitor sees when they follow the link.
  const accent = accentForSlug(page.url)

  return renderOgCard({
    eyebrow: docsSection(page.url).label ?? 'Documentation',
    title: page.data.title,
    description: clampOgText(page.data.description),
    footer: `${brand.domain}${page.url}`,
    accent,
    // The hero film's light, in this entity's colour.
    backdrop: accent,
  })
}
