/**
 * Localized campaigns: the dev app with Payload localization (`NEWSLETTER_LOCALES=en,hr,de`, see
 * vitest.localized.config.js). Subscribers carry a `language`; every list keeps one segment per
 * language; a campaign is written per language and sent as one broadcast per language.
 */
import type { Endpoint, Payload } from 'payload'

import config from '@payload-config'
import fs from 'fs'
import path from 'path'
import { createPayloadRequest, getPayload } from 'payload'
import { fileURLToPath } from 'url'
import { afterAll, beforeAll, beforeEach, describe, expect, test } from 'vitest'

import { getResendMock } from './resend-mock/start.js'

const dirname = path.dirname(fileURLToPath(import.meta.url))

let payload: Payload
let userId: number | string

const mock = () => getResendMock()
const html = (value: string) => value.replaceAll('<!-- -->', '')
const segmentMembers = (segmentId: string) =>
  [...(mock().state.segments.get(segmentId)?.members ?? [])].sort()

type LocaleSegment = { locale: string; memberCount?: null | number; segmentId: string }
const segmentOf = (list: { localeSegments?: LocaleSegment[] | null }, locale: string) =>
  list.localeSegments!.find((s) => s.locale === locale)!

async function body(markdown: string) {
  const { markdownToLexical } = await import('@payload-solutions/plugin-resend-broadcasts')
  return (await markdownToLexical(payload.config, markdown)) as never
}

async function subscriber(data: Record<string, unknown>) {
  return payload.create({ collection: 'subscribers', data: data as never })
}

async function list(data: Record<string, unknown>) {
  const doc = await payload.create({ collection: 'newsletter-lists', data: data as never })
  await payload.resendBroadcasts.idle()
  return payload.findByID({ id: doc.id, collection: 'newsletter-lists' })
}

async function call(
  collection: string,
  pathname: string,
  init: { body?: unknown; method?: string } = {},
) {
  const method = init.method ?? 'POST'
  const request = new Request(`http://localhost:3500/api/${collection}/${pathname}`, {
    body: method === 'GET' ? undefined : JSON.stringify(init.body ?? {}),
    headers: { 'Content-Type': 'application/json' },
    method,
  })
  const req = await createPayloadRequest({ config, request })
  req.user = {
    ...(await payload.findByID({ id: userId, collection: 'users' })),
    collection: 'users',
  } as never
  const endpoints = payload.collections[collection as 'users'].config.endpoints as Endpoint[]
  const [id, ...rest] = pathname.split('?')[0].split('/')
  const endpoint = endpoints.find(
    (e) => e.path === `/:id/${rest.join('/')}` && e.method === method.toLowerCase(),
  )!
  req.routeParams = { id }
  return endpoint.handler(req)
}

/** A campaign written in English, and in each language given. */
async function campaign(translations: Record<string, { body: string; subject: string }> = {}) {
  const everyone = await list({ name: 'Everyone', source: 'subscribers' })
  const doc = await payload.create({
    collection: 'newsletter-campaigns',
    data: {
      name: 'October',
      body: await body('# Hello {{firstName|friend}}\n\nThe October news.'),
      list: everyone.id,
      subject: 'October news',
    } as never,
    locale: 'en',
  })
  for (const [locale, copy] of Object.entries(translations)) {
    await payload.update({
      id: doc.id,
      collection: 'newsletter-campaigns',
      data: { body: await body(copy.body), subject: copy.subject } as never,
      locale: locale as never,
    })
  }
  return doc
}

const CROATIAN = { body: '# Pozdrav {{firstName|prijatelju}}\n\nListopadske vijesti.', subject: 'Listopadske vijesti' }
const GERMAN = { body: '# Hallo {{firstName|Freund}}\n\nDie Oktober-Nachrichten.', subject: 'Oktober-Nachrichten' }

beforeAll(async () => {
  for (const f of ['test-localized.db', 'test-localized.db-journal']) {
    fs.rmSync(path.resolve(dirname, f), { force: true })
  }
  payload = await getPayload({ config })
  const user = await payload.create({
    collection: 'users',
    data: { name: 'Dev User', email: 'dev@payloadcms.com', password: 'test' },
  })
  userId = user.id
  await payload.updateGlobal({ slug: 'newsletter-settings', data: { siteName: 'Acme Weekly' } })
})

afterAll(async () => {
  await payload.resendBroadcasts.idle()
  await payload.destroy()
})

beforeEach(async () => {
  await payload.resendBroadcasts.idle()
  for (const slug of ['newsletter-campaigns', 'newsletter-lists', 'subscribers'] as const) {
    await payload.delete({ collection: slug, where: { id: { exists: true } } })
  }
  await payload.resendBroadcasts.idle()
  mock().reset()
})

describe('localized lists', () => {
  test('should keep one segment per language and fill each with the readers of that language', async () => {
    await subscriber({ email: 'ana@example.com', language: 'hr' })
    await subscriber({ email: 'ben@example.com', language: 'en' })
    await subscriber({ email: 'cleo@example.com', language: 'de' })
    await subscriber({ email: 'dino@example.com', language: 'hr' })

    const everyone = await list({ name: 'Everyone', source: 'subscribers' })

    expect(everyone.localeSegments!.map((s: LocaleSegment) => s.locale)).toEqual(['en', 'hr', 'de'])
    expect(segmentMembers(everyone.segmentId!)).toHaveLength(4)
    expect(segmentMembers(segmentOf(everyone, 'hr').segmentId)).toEqual([
      'ana@example.com',
      'dino@example.com',
    ])
    expect(segmentMembers(segmentOf(everyone, 'en').segmentId)).toEqual(['ben@example.com'])
    expect(segmentOf(everyone, 'hr').memberCount).toBe(2)
    expect(mock().state.segments.get(segmentOf(everyone, 'de').segmentId)?.name).toBe(
      'Everyone (de)',
    )
  })

  test('should move a reader to the segment of their new language, and add new readers to theirs', async () => {
    const ana = await subscriber({ email: 'ana@example.com', language: 'hr' })
    const everyone = await list({ name: 'Everyone', source: 'subscribers' })

    await payload.update({ id: ana.id, collection: 'subscribers', data: { language: 'de' } })
    await subscriber({ email: 'ben@example.com', language: 'hr' })

    expect(segmentMembers(segmentOf(everyone, 'hr').segmentId)).toEqual(['ben@example.com'])
    expect(segmentMembers(segmentOf(everyone, 'de').segmentId)).toEqual(['ana@example.com'])
  })

  test('should delete every language segment with the list', async () => {
    const everyone = await list({ name: 'Everyone', source: 'subscribers' })
    await payload.delete({ id: everyone.id, collection: 'newsletter-lists' })
    for (const s of everyone.localeSegments!) {
      expect(mock().state.segments.has(s.segmentId)).toBe(false)
    }
  })
})

describe('localized campaigns', () => {
  test('should preview in the subscriber’s language, or in the language asked for', async () => {
    const ana = await subscriber({ name: 'Ana Horvat', email: 'ana@example.com', language: 'hr' })
    await subscriber({ email: 'ben@example.com', language: 'en' })
    const doc = await campaign({ hr: CROATIAN })

    const asAna = await (
      await call('newsletter-campaigns', `${doc.id}/preview`, {
        body: { subscriber: { id: ana.id, collection: 'subscribers' } },
      })
    ).json()
    expect(asAna.locale).toBe('hr')
    expect(asAna.subject).toBe('Listopadske vijesti')
    expect(html(asAna.html)).toContain('Pozdrav Ana')
    expect(asAna.html).toContain('lang="hr"')
    expect(asAna.languages).toEqual([
      { code: 'en', label: 'en', readers: 1, translated: true },
      { code: 'hr', label: 'hr', readers: 1, translated: true },
      { code: 'de', label: 'de', readers: 0, translated: false },
    ])

    const inEnglish = await (
      await call('newsletter-campaigns', `${doc.id}/preview`, {
        body: { locale: 'en', subscriber: { id: ana.id, collection: 'subscribers' } },
      })
    ).json()
    expect(html(inEnglish.html)).toContain('Hello Ana')
  })

  test('should render unsaved copy from the editor for Live Preview', async () => {
    const doc = await campaign()
    const res = await call('newsletter-campaigns', `${doc.id}/preview`, {
      body: {
        draft: { body: await body('Still typing'), subject: 'Draft subject' },
        htmlOnly: true,
        locale: 'de',
      },
    })
    const json = await res.json()
    expect(json).toMatchObject({ locale: 'de', subject: 'Draft subject' })
    expect(html(json.html)).toContain('Still typing')
    expect(json.variables).toBeUndefined()

    const page = await call('newsletter-campaigns', `${doc.id}/live`, { method: 'GET' })
    expect(page.headers.get('content-type')).toContain('text/html')
    expect(await page.text()).toContain('payload-live-preview')

    const config = payload.collections['newsletter-campaigns'].config.admin.livePreview
    expect(config?.url).toBeTypeOf('function')
  })

  test('should refuse to send while a language with readers is not written', async () => {
    await subscriber({ email: 'ana@example.com', language: 'hr' })
    await subscriber({ email: 'ben@example.com', language: 'en' })
    const doc = await campaign()

    await expect(payload.resendBroadcasts.send(doc.id)).rejects.toThrow(
      /Missing: hr \(hr\), 1 reader/,
    )
    expect(mock().state.broadcasts.size).toBe(0)
  })

  test('should send one broadcast per language with readers, each to its segment and in its language', async () => {
    await subscriber({ email: 'ana@example.com', language: 'hr' })
    await subscriber({ email: 'dino@example.com', language: 'hr' })
    await subscriber({ email: 'ben@example.com', language: 'en' })
    // German has no readers: it needs no copy and gets no broadcast.
    const doc = await campaign({ hr: CROATIAN })

    const sent = await payload.resendBroadcasts.send(doc.id)
    expect(sent.status).toBe('sending')
    expect(sent.broadcasts!.map((b) => [b.locale, b.recipients, b.status])).toEqual([
      ['en', 1, 'queued'],
      ['hr', 2, 'queued'],
    ])

    const everyone = await payload.findByID({
      id: (sent.list as { id: number }).id,
      collection: 'newsletter-lists',
    })
    const hr = mock().state.broadcasts.get(sent.broadcasts![1].broadcastId)!
    expect(hr).toMatchObject({
      name: 'October (hr)',
      segment_id: segmentOf(everyone, 'hr').segmentId,
      status: 'queued',
      subject: 'Listopadske vijesti',
    })
    expect(html(hr.html)).toContain('Pozdrav {{{contact.first_name|prijatelju}}}')
    expect(hr.html).toContain('{{{RESEND_UNSUBSCRIBE_URL}}}')
    const en = mock().state.broadcasts.get(sent.broadcasts![0].broadcastId)!
    expect(en.subject).toBe('October news')

    for (const b of mock().state.broadcasts.values()) {
      b.created_at = new Date(Date.now() - 5000).toISOString()
    }
    const refreshed = await payload.resendBroadcasts.refreshStatus(doc.id)
    expect(refreshed.status).toBe('sent')
    expect(refreshed.broadcasts!.every((b) => b.status === 'sent')).toBe(true)
  })

  test('should schedule every language, and cancel them all back to a draft', async () => {
    await subscriber({ email: 'ana@example.com', language: 'hr' })
    await subscriber({ email: 'cleo@example.com', language: 'de' })
    await subscriber({ email: 'ben@example.com', language: 'en' })
    const doc = await campaign({ de: GERMAN, hr: CROATIAN })
    const at = new Date(Date.now() + 3_600_000).toISOString()

    const scheduled = await payload.resendBroadcasts.send(doc.id, { scheduledAt: at })
    expect(scheduled.status).toBe('scheduled')
    expect(scheduled.broadcasts).toHaveLength(3)
    for (const b of scheduled.broadcasts!) {
      expect(mock().state.broadcasts.get(b.broadcastId)).toMatchObject({
        scheduled_at: at,
        status: 'queued',
      })
    }

    const cancelled = await payload.resendBroadcasts.cancel(doc.id)
    expect(cancelled).toMatchObject({ broadcasts: [], status: 'draft' })
    expect(mock().state.broadcasts.size).toBe(0)
  })

  test('should send nothing when Resend refuses one language’s broadcast', async () => {
    await subscriber({ email: 'ana@example.com', language: 'hr' })
    await subscriber({ email: 'ben@example.com', language: 'en' })
    const doc = await campaign({ hr: CROATIAN })
    const everyone = await payload.findByID({
      id: (doc.list as { id: number }).id ?? doc.list,
      collection: 'newsletter-lists',
    })
    mock().state.segments.delete(segmentOf(everyone, 'hr').segmentId)

    await expect(payload.resendBroadcasts.send(doc.id)).rejects.toThrow(/segment_id/)
    expect(mock().state.broadcasts.size).toBe(0)
    const failed = await payload.findByID({ id: doc.id, collection: 'newsletter-campaigns' })
    expect(failed.status).toBe('failed')
  })

  test('should put the footer and unsubscribe label of the campaign’s language under it', async () => {
    await payload.updateGlobal({
      slug: 'newsletter-settings',
      data: { footer: await body('You signed up at Acme.'), unsubscribeLabel: 'Unsubscribe' },
      locale: 'en',
    })
    await payload.updateGlobal({
      slug: 'newsletter-settings',
      data: { footer: await body('Prijavili ste se na Acme.'), unsubscribeLabel: 'Odjava' },
      locale: 'hr',
    })
    const doc = await campaign({ hr: CROATIAN })

    const hr = await payload.resendBroadcasts.render({ campaign: doc.id, locale: 'hr' })
    expect(html(hr.html)).toContain('Prijavili ste se na Acme.')
    expect(html(hr.html)).toContain('Odjava')
    const en = await payload.resendBroadcasts.render({ campaign: doc.id, locale: 'en' })
    expect(html(en.html)).toContain('You signed up at Acme.')
  })
})
