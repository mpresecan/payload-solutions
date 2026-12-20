import { getCaseStudy } from '@/lib/case-studies'

import CaseStudyOgImage from '../opengraph-image'

export const revalidate = 300

type Context = { params: Promise<{ slug: string }> }

/**
 * The case study's Open Graph card at a URL that does not change: /case-studies/<slug>/card.png.
 * Next adds a hash to the `opengraph-image` URL because it sits in a route group, so the
 * Article structured data has nothing fixed to point at there.
 */
export async function GET(_request: Request, context: Context) {
  const { slug } = await context.params
  if (!(await getCaseStudy(slug))) return new Response('Not found', { status: 404 })
  return CaseStudyOgImage(context)
}
