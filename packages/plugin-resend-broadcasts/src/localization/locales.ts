import type { Config, PayloadRequest } from 'payload'

import type { SanitizedLocalization, SanitizedSource } from '../types.js'

import { getByPath } from '../sources/subscriber.js'

/**
 * Payload's locales as the plugin uses them, the default first, or null when campaigns are not
 * localized (no `localization` in the config, or the plugin option `localization: false`).
 */
export function readLocalization(
  config: Pick<Config, 'localization'>,
  option?: false,
): null | SanitizedLocalization {
  const localization = config.localization
  if (option === false || !localization || !localization.locales?.length) {
    return null
  }
  const locales = localization.locales.map((locale) =>
    typeof locale === 'string'
      ? { code: locale, label: locale }
      : { code: locale.code, label: labelOf(locale.label, locale.code) },
  )
  const defaultLocale = locales.some((l) => l.code === localization.defaultLocale)
    ? localization.defaultLocale
    : locales[0].code
  return {
    defaultLocale,
    locales: [
      ...locales.filter((l) => l.code === defaultLocale),
      ...locales.filter((l) => l.code !== defaultLocale),
    ],
  }
}

function labelOf(label: unknown, code: string): string {
  if (typeof label === 'string' && label) {
    return label
  }
  if (label && typeof label === 'object') {
    const byLanguage = label as Record<string, string>
    return byLanguage.en || Object.values(byLanguage).find(Boolean) || code
  }
  return code
}

/**
 * One of the configured locale codes for any value: an exact code, a code in another case, a
 * regional variant (`hr-HR` → `hr`), and the default locale for anything else.
 */
export function toLocale(localization: SanitizedLocalization, value: unknown): string {
  if (typeof value === 'string' && value.trim()) {
    const wanted = value.trim().toLowerCase()
    const codes = localization.locales.map((l) => l.code)
    const exact = codes.find((code) => code.toLowerCase() === wanted)
    if (exact) {
      return exact
    }
    const base = wanted.split(/[-_]/)[0]
    const regional = codes.find((code) => code.toLowerCase() === base)
    if (regional) {
      return regional
    }
  }
  return localization.defaultLocale
}

/** The language a subscriber document reads, from the source's `locale` path or function. */
export function subscriberLocale(
  localization: SanitizedLocalization,
  source: Pick<SanitizedSource, 'locale'>,
  doc: Record<string, unknown>,
): string {
  let raw: unknown
  try {
    raw =
      typeof source.locale === 'function'
        ? source.locale({ doc })
        : source.locale
          ? getByPath(doc, source.locale)
          : undefined
  } catch {
    raw = undefined
  }
  return toLocale(localization, raw)
}

export function localeLabel(localization: SanitizedLocalization, code: string): string {
  return localization.locales.find((l) => l.code === code)?.label ?? code
}

/**
 * Run a Local API call in another language without changing the request's own. Payload writes the
 * `locale` and `fallbackLocale` of a call onto the `req` it is given, so a read in one language
 * inside a hook would otherwise switch the save that is running to that language.
 */
export async function keepingRequestLocale<T>(
  req: PayloadRequest | undefined,
  fn: () => Promise<T>,
): Promise<T> {
  if (!req) {
    return fn()
  }
  const { fallbackLocale, locale } = req
  try {
    return await fn()
  } finally {
    req.locale = locale
    req.fallbackLocale = fallbackLocale
  }
}
