import { loader } from 'fumadocs-core/source'
import type { Folder, Node } from 'fumadocs-core/page-tree'
import { pageSchema } from 'fumadocs-core/source/schema'
import { defineDocs } from 'fumadocs-mdx/macro'
import { z } from 'zod'

/**
 * All product documentation lives in the monorepo's /docs directory (MDX) and is rendered at
 * payload.solutions/docs/*. Payload Stack, Payload Clock and every plugin link here.
 */
const docs = defineDocs({
  dir: '../../docs',
  docs: {
    /**
     * `title` names a page inside its product ("Configuration") for the sidebar and the H1.
     * `seoTitle` is the same page named on its own, for search results and shared links, where
     * seven pages called "Configuration" cannot be told apart.
     */
    schema: pageSchema.extend({ seoTitle: z.string().max(45).optional() }),
    // Serves every page as Markdown at /docs/<page>.md (src/lib/llm-text.ts).
    postprocess: { includeProcessedMarkdown: true },
    // From git. Only published when the clone has full history: see DOCS_DATES_TRUSTED.
    lastModified: true,
  },
})

const isRootFolder = (node: Node): node is Folder => node.type === 'folder' && Boolean(node.root)

export const source = loader({
  baseUrl: '/docs',
  source: docs.toFumadocsSource(),
  pageTree: {
    transformers: [
      {
        /**
         * Every product and plugin folder is a Fumadocs root folder: the sidebar then shows one
         * of them at a time, with a select on top to switch. That select only offers root
         * folders that are siblings, so the plugins — which live under `plugins/` — are lifted
         * to the top of the page tree here, in place of the section they came from. Only the
         * tree changes; their URLs stay /docs/plugins/*.
         */
        root(node) {
          const children: Node[] = []

          for (const child of node.children) {
            if (child.type === 'folder' && !child.root && child.children.some(isRootFolder)) {
              if (child.index) children.push(child.index)
              children.push(...child.children)
              continue
            }

            children.push(child)
          }

          return { ...node, children }
        },
      },
    ],
  },
})
