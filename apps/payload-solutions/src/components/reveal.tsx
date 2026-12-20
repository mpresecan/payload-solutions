/**
 * The shared enter-on-scroll motion lives in the brand package so every site moves alike.
 *
 * Keep this file to the re-exports. Every public page imports it, and it once also held
 * PostHogIdentify, whose `useAuth` pulled the whole Payload admin UI library into all of them.
 */
export { Reveal } from '@payload-solutions/brand/reveal'
export type { RevealProps, RevealVariant } from '@payload-solutions/brand/reveal'
