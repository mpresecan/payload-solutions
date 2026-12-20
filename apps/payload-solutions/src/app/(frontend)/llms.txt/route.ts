import type { Folder, Item, Node } from 'fumadocs-core/page-tree'
import { INDEPENDENCE_NOTICE, SOLUTIONS_URL, brands } from '@payload-solutions/brand'

import { source } from '@/lib/source'

export const dynamic = 'force-static'

const pagesOf = (nodes: Node[]): Item[] =>
  nodes.flatMap((node) => {
    if (node.type === 'page') return [node]
    if (node.type === 'folder') return [...(node.index ? [node.index] : []), ...pagesOf(node.children)]
    return []
  })

const line = (node: Item) => {
  const data = source.getNodePage(node)?.data
  return `- [${data?.title ?? node.url}](${SOLUTIONS_URL}${node.url}.md)${data?.description ? `: ${data.description}` : ''}`
}

/**
 * The site's index for coding agents and other LLM clients (llmstxt.org): what this is, the
 * pages that matter, then every docs page as a link to its Markdown version, one section per
 * product. URLs are absolute because people paste this file into a chat.
 */
export function GET() {
  const tree = source.getPageTree().children
  const folders = tree.filter((node): node is Folder => node.type === 'folder')
  const loose = tree.filter((node): node is Item => node.type === 'page')

  const main = [
    `- [Home](${SOLUTIONS_URL}): Products, plugins, roadmap and contact.`,
    `- [Payload Stack](${brands.stack.url}): ${brands.stack.description}`,
    `- [Payload Stack Pro](${SOLUTIONS_URL}/pro): Finished products installed on top of Payload Stack as source code. Free during the alpha and beta.`,
    `- [Case studies](${SOLUTIONS_URL}/case-studies): Products built on Payload CMS, for clients and for ourselves.`,
    ...loose.map(line),
  ]

  const text = [
    `# ${brands.solutions.name}`,
    `> ${brands.solutions.description}`,
    INDEPENDENCE_NOTICE,
    ['## Main pages', main.join('\n')].join('\n\n'),
    ...folders.map((folder) =>
      [`## ${source.getNodeMeta(folder)?.data.title ?? folder.name}`, pagesOf([folder]).map(line).join('\n')].join('\n\n'),
    ),
  ].join('\n\n')

  return new Response(`${text}\n`, {
    headers: {
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'public, max-age=3600, s-maxage=3600',
    },
  })
}
