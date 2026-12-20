import type { Metadata } from 'next'
import { GridColumns } from '@payload-solutions/brand/grid-columns'
import { ActionRow, Eyebrow } from '@payload-solutions/brand/lattice'
import { ThemeBand } from '@payload-solutions/brand/theme-band'

import { SiteFooter } from '@/components/site-footer'
import { SiteHeader } from '@/components/site-header'

export const metadata: Metadata = { title: 'Page not found' }

/** Every missing page of the marketing site and the docs. Next answers with a real 404 and noindex. */
export default function NotFound() {
  return (
    <>
      <SiteHeader />
      <main id="main" className="flex-1">
        <ThemeBand theme="dark" as="div" className="relative -mt-header pt-header">
          <GridColumns fadeTop />
          <section className="container-content py-20 lg:py-32" aria-labelledby="not-found-heading">
            <Eyebrow className="mb-7">404</Eyebrow>
            <h1 id="not-found-heading" className="display-xl text-balance">
              This page does not exist.
            </h1>
            <p className="lead mt-7 max-w-[36rem] text-pretty">
              The link may be out of date, or the page may have moved.
            </p>
            <div className="mt-11 max-w-[36rem] border-t border-border">
              <ActionRow href="/docs">Documentation</ActionRow>
              <ActionRow href="/docs/plugins">Plugins</ActionRow>
              <ActionRow href="/">Home page</ActionRow>
            </div>
          </section>
        </ThemeBand>
      </main>
      <SiteFooter />
    </>
  )
}
