import type { Node } from 'fumadocs-core/page-tree'

import { source } from '@/lib/source'

export interface DocsSection {
  /** The product or plugin folder's title from its meta.json, e.g. "Payload Stack". */
  label?: string
  /** That folder's own index page. */
  url?: string
}

/**
 * The product or plugin a page belongs to, taken from the page tree rather than parsed out
 * of the slug: every product and plugin folder is a Fumadocs root folder, and its `name` is
 * the title from that folder's meta.json ("Payload Stack", "Cookie Consent for Payload"). A
 * page that sits outside any root folder (/docs itself, and each section's own index page)
 * has no section above it and comes back empty.
 */
export function docsSection(url: string): DocsSection {
  return findSection(source.pageTree.children, url, {}) ?? {}
}

/**
 * `null` means "not in this branch"; `{}` means "found, no section". The two have to stay
 * distinct or the search returns the first branch it walks.
 */
function findSection(nodes: Node[], url: string, current: DocsSection): DocsSection | null {
  for (const node of nodes) {
    if (node.type === 'page' && node.url === url) return current
    if (node.type !== 'folder') continue
    if (node.index?.url === url) return current

    const name = typeof node.name === 'string' ? node.name : undefined
    const found = findSection(node.children, url, node.root && name ? { label: name, url: node.index?.url } : current)
    if (found) return found
  }
  return null
}
