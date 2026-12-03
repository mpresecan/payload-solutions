import defaultMdxComponents from 'fumadocs-ui/mdx'
import type { MDXComponents } from 'mdx/types'

import { DocsClip } from '@/components/docs-clip'
import { ProCta } from '@/components/pro-cta'
import { Screenshot } from '@/components/screenshot'

export function getMDXComponents(components?: MDXComponents) {
  return {
    ...defaultMdxComponents,
    Clip: DocsClip,
    ProCta,
    Screenshot,
    ...components,
  } satisfies MDXComponents
}

export const useMDXComponents = getMDXComponents

declare global {
  type MDXProvidedComponents = ReturnType<typeof getMDXComponents>
}
