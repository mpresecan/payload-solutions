import { OG_CONTENT_TYPE, OG_SIZE, renderOgCard } from '../og-card'

export const alt = 'Payload Stack Pro: start from the product, not the boilerplate.'
export const size = OG_SIZE
export const contentType = OG_CONTENT_TYPE

/** The /pro card: the page's own headline and offer, in Payload Stack's accent. */
export default async function OpenGraphImage() {
  return renderOgCard({
    eyebrow: 'Payload Stack Pro · Alpha',
    title: 'Start from the product, not the boilerplate.',
    description: 'Finished products on Payload Stack, as source code you own. Free during the alpha and beta.',
    footer: 'payload.solutions/pro',
    accent: 'stack',
    backdrop: 'stack',
  })
}
