import { notFound } from 'next/navigation'

// Rendered per request: a cached page per mistyped URL is a cache anyone can fill.
export const dynamic = 'force-dynamic'

/**
 * Any URL no other route claims. The site has several root layouts, so Next has no single one to
 * draw an unmatched URL in and falls back to its bare 404; this hands it to ../not-found.tsx.
 */
export default function MissingPage() {
  notFound()
}
