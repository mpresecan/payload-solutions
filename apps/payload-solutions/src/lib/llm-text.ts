import { SOLUTIONS_URL } from '@payload-solutions/brand'

import { source } from '@/lib/source'

type DocsPage = NonNullable<ReturnType<typeof source.getPage>>

/** Where a docs page is served as Markdown: its own URL plus `.md` (see next.config.ts). */
export const markdownPath = (page: DocsPage) => `${page.url}.md`

/**
 * One docs page as Markdown, for coding agents and for the page's own "Copy Markdown" button.
 * Root-relative links are made absolute, because this text is read outside the site.
 */
export async function getLLMText(page: DocsPage) {
  const body = (await page.data.getText('processed')).replaceAll('](/', `](${SOLUTIONS_URL}/`)
  return [`# ${page.data.title}`, `Source: ${SOLUTIONS_URL}${page.url}`, page.data.description && `> ${page.data.description}`, body]
    .filter(Boolean)
    .join('\n\n')
}
