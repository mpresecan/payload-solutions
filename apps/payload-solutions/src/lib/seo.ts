import { brands } from '@payload-solutions/brand'

const SUFFIX = ` | ${brands.solutions.name}`
/** Google cuts titles by pixel width; about 60 characters fit. */
const TITLE_MAX = 60
const DESCRIPTION_MAX = 160

/**
 * The page's <title>. The brand suffix comes from the root layout's template; a title that
 * would be cut off with it goes out alone, because Google shows the site name above it anyway.
 */
export function pageTitle(title: string): string | { absolute: string } {
  return title.length + SUFFIX.length > TITLE_MAX ? { absolute: title } : title
}

/**
 * A meta description from longer copy: whole sentences while they fit, otherwise cut at a word.
 * The page itself keeps showing the full text.
 */
export function metaDescription(text: string): string {
  if (text.length <= DESCRIPTION_MAX) return text

  let out = ''
  for (const sentence of text.match(/[^.!?]+[.!?]+(?=\s|$)\s*/g) ?? []) {
    if ((out + sentence).trim().length > DESCRIPTION_MAX) break
    out += sentence
  }
  if (out.trim().length >= 80) return out.trim()

  const cut = text.slice(0, DESCRIPTION_MAX - 1)
  return `${cut.slice(0, cut.lastIndexOf(' ')).replace(/[\s,;:.]+$/, '')}…`
}
