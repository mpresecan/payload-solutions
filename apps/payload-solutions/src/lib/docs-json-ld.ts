import { GITHUB_REPO_URL, brands } from '@payload-solutions/brand'
import { type Crumb, ORGANIZATION_ID, breadcrumbLd } from '@payload-solutions/brand/json-ld'

import { sourceForPath } from '@/lib/docs-source'
import { PRO_SOFTWARE_ID } from '@/lib/pro'
import { source } from '@/lib/source'

const BASE = brands.solutions.url

type DocsPage = NonNullable<ReturnType<typeof source.getPage>>

/** Shorter labels for the two overview pages, whose own titles read oddly inside a trail. */
const CRUMB_LABELS: Record<string, string> = {
  '/docs': 'Documentation',
  '/docs/plugins': 'Plugins',
}

/** Pages that are only a list of links: no article, just their place in the trail. */
const OVERVIEW_URLS = ['/docs', '/docs/plugins']

/**
 * The pages above this one, then the page itself. Built from the slug rather than the page
 * tree: the tree lifts the plugins out of `plugins/` (see lib/source.ts), and a step is only
 * worth listing when there is a page behind it.
 */
function crumbsFor(page: DocsPage): Crumb[] {
  const trail: Crumb[] = []
  for (let depth = 0; depth <= page.slugs.length; depth++) {
    const step = source.getPage(page.slugs.slice(0, depth))
    if (step)
      trail.push({ name: CRUMB_LABELS[step.url] ?? step.data.title, url: `${BASE}${step.url}` })
  }
  return trail
}

/**
 * A plugin's docs root describes the plugin itself. Everything here is derived from the same
 * source map the sidebar link uses (lib/docs-source.ts), where `packages/plugin-x` is published
 * on npm as `@payload-solutions/plugin-x`. No version: it would go stale between releases.
 */
function pluginLd(root: DocsPage) {
  const { path, url: codeRepository } = sourceForPath(root.url)
  if (!path?.startsWith('packages/')) return null
  return {
    '@type': 'SoftwareSourceCode',
    '@id': `${BASE}${root.url}#software`,
    name: root.data.title,
    description: root.data.description,
    url: `${BASE}${root.url}`,
    codeRepository,
    programmingLanguage: 'TypeScript',
    license: `${GITHUB_REPO_URL}/blob/main/LICENSE`,
    isAccessibleForFree: true,
    sameAs: `https://www.npmjs.com/package/@payload-solutions/${path.slice('packages/'.length)}`,
    publisher: { '@id': ORGANIZATION_ID },
  }
}

/** What a docs page is about, as a short reference to the full node on the product's own page. */
function subjectOf(page: DocsPage) {
  const [section, plugin] = page.slugs
  if (section === 'payload-stack') {
    return {
      '@type': 'SoftwareApplication',
      '@id': `${brands.stack.url}/#software`,
      name: brands.stack.name,
      url: brands.stack.url,
    }
  }
  if (section === 'payload-stack-pro') {
    return {
      '@type': 'SoftwareApplication',
      '@id': PRO_SOFTWARE_ID,
      name: 'Payload Stack Pro',
      url: `${BASE}/pro`,
    }
  }
  if (section === 'plugins' && plugin) {
    const root = source.getPage([section, plugin])
    const software = root && pluginLd(root)
    if (software)
      return {
        '@type': software['@type'],
        '@id': software['@id'],
        name: software.name,
        url: software.url,
      }
  }
  return null
}

/**
 * Structured data for one docs page: its breadcrumb, the article, and on a plugin's root page the
 * plugin. `null` on /docs, which has nothing above it. `dateModified` follows the sitemap's
 * rule: git's date when the build could read it, otherwise nothing.
 */
export function docsPageLd(page: DocsPage) {
  const crumbs = crumbsFor(page)
  if (crumbs.length < 2) return null

  const graph: Array<Record<string, unknown>> = [breadcrumbLd(crumbs)]
  const url = `${BASE}${page.url}`

  if (!OVERVIEW_URLS.includes(page.url)) {
    const about = subjectOf(page)
    graph.push({
      '@type': 'TechArticle',
      '@id': `${url}#article`,
      headline: page.data.title,
      description: page.data.description,
      url,
      mainEntityOfPage: url,
      image: [`${BASE}/docs-og`, ...page.slugs, 'image.png'].join('/'),
      inLanguage: 'en',
      ...(process.env.DOCS_DATES_TRUSTED && page.data.lastModified && { dateModified: page.data.lastModified.toISOString() }),
      isPartOf: { '@id': `${BASE}/#website` },
      publisher: { '@id': ORGANIZATION_ID },
      ...(about && { about }),
    })
  }

  const isPluginRoot = page.slugs.length === 2 && page.slugs[0] === 'plugins'
  const plugin = isPluginRoot ? pluginLd(page) : null
  if (plugin) graph.push(plugin)

  return { '@context': 'https://schema.org', '@graph': graph }
}
