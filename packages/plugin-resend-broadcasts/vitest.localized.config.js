import base from './vitest.config.js'

/** The integration tests of localized campaigns: the dev app with `NEWSLETTER_LOCALES` set. */
export default (env) => {
  const config = base(env)
  process.env.NEWSLETTER_LOCALES ??= 'en,hr,de'
  return {
    ...config,
    test: {
      ...config.test,
      exclude: ['dev/e2e.spec.ts', '**/node_modules/**'],
      include: ['dev/localized.spec.ts'],
    },
  }
}
