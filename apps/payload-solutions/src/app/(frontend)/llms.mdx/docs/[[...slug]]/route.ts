import { SOLUTIONS_URL } from '@payload-solutions/brand'

import { getLLMText } from '@/lib/llm-text'
import { source } from '@/lib/source'

export const dynamic = 'force-static'
export const dynamicParams = false

/** Every docs page as Markdown, reached at /docs/<page>.md through the rewrite in next.config.ts. */
export async function GET(_request: Request, { params }: { params: Promise<{ slug?: string[] }> }) {
  const { slug } = await params
  const page = source.getPage(slug)
  if (!page) return new Response('Not found', { status: 404 })

  return new Response(await getLLMText(page), {
    headers: {
      'Content-Type': 'text/markdown; charset=utf-8',
      // The same URL answers HTML or Markdown depending on the request.
      Vary: 'Accept',
      // The HTML page stays the one search engines index.
      Link: `<${SOLUTIONS_URL}${page.url}>; rel="canonical"`,
    },
  })
}

export function generateStaticParams() {
  return source.generateParams()
}
