import type { Endpoint } from 'payload'

import type { Runtime } from '../runtime.js'
import type { CampaignDoc, SanitizedOptions } from '../types.js'
import type { SubscriberRef } from './helpers.js'

import {
  campaignList,
  cancelCampaign,
  hasCopy,
  imagesReadersCannotLoad,
  loadCampaign,
  refreshCampaign,
  renderFor,
  sendCampaign,
  sendTest,
} from '../campaigns.js'
import { toLocale } from '../localization/locales.js'
import { campaignLanguages } from '../localization/send.js'
import {
  createResolver,
  getSettings,
  resolveGlobals,
  sampleSubscriber,
  variableCatalog,
} from '../render/render.js'
import { guarded, loadSubscriber, readJson, routeId } from './helpers.js'
import { livePreviewPage } from './live-preview.js'

/** The saved campaign with the editor's unsaved copy laid over it. Only copy fields are taken. */
function withDraft(
  saved: CampaignDoc,
  draft: Partial<Pick<CampaignDoc, 'body' | 'previewText' | 'subject' | 'template'>>,
): CampaignDoc {
  const out = { ...saved }
  if (typeof draft.subject === 'string') {
    out.subject = draft.subject
  }
  if (typeof draft.previewText === 'string' || draft.previewText === null) {
    out.previewText = draft.previewText
  }
  if (draft.body && typeof draft.body === 'object' && 'root' in draft.body) {
    out.body = draft.body
  }
  if (typeof draft.template === 'string') {
    out.template = draft.template
  }
  return out
}

/**
 * `/api/<campaigns>/:id/…` — what the Preview & send tab talks to:
 * `preview`, `test`, `send`, `cancel`, `refresh`.
 */
export function createCampaignEndpoints(options: SanitizedOptions, runtime: Runtime): Endpoint[] {
  const { localization } = options
  const ctx = (req: Parameters<Endpoint['handler']>[0]) => ({
    client: runtime.client(),
    options,
    payload: req.payload,
    req,
  })

  return [
    {
      handler: guarded(options.access.manage, async (req) => {
        const body = await readJson<{
          /** Unsaved copy from the editor (live preview): rendered instead of the saved one. */
          draft: Partial<Pick<CampaignDoc, 'body' | 'previewText' | 'subject' | 'template'>>
          /** Only render: skip the list, the languages and the variables (live preview). */
          htmlOnly: boolean
          locale: string
          subscriber: SubscriberRef
        }>(req)
        const id = routeId(req)
        const loaded = await loadSubscriber(runtime, req, body.subscriber)
        const subscriber = loaded ?? sampleSubscriber(options)
        // The language shown: the one asked for, else the subscriber's, else the default.
        const locale = localization
          ? toLocale(localization, body.locale || subscriber.locale)
          : undefined
        // A written language is shown exactly as it is sent (no preview text borrowed from another
        // language); one not written yet falls back, so there is still something to look at.
        const own = localization
          ? await loadCampaign(ctx(req), id, { fallback: false, locale })
          : null
        const saved =
          own && hasCopy(own) ? own : await loadCampaign(ctx(req), id, { locale })
        const campaign = body.draft ? withDraft(saved, body.draft) : saved
        const rendered = await renderFor(ctx(req), campaign, {
          locale,
          mode: 'preview',
          subscriber,
        })
        if (body.htmlOnly) {
          return Response.json({
            html: rendered.html,
            locale: locale ?? null,
            preheader: rendered.preheader,
            subject: rendered.subject,
          })
        }

        const settings = await getSettings(req.payload, options, req, locale)
        const globals = await resolveGlobals(req.payload, options, settings)
        const { resolve } = createResolver({
          globals,
          mode: 'preview',
          options,
          subscriber,
          unsubscribeUrl: '(unsubscribe link)',
        })
        const variables = variableCatalog(options, globals).map((info) => ({
          ...info,
          used: info.token in rendered.variables,
          value: resolve(info.token, undefined) ?? '',
        }))
        const list = campaignList(campaign)

        return Response.json({
          campaign: {
            broadcastId: campaign.broadcastId ?? null,
            broadcasts: campaign.broadcasts ?? [],
            lastError: campaign.lastError ?? null,
            scheduledAt: campaign.scheduledAt ?? null,
            sentAt: campaign.sentAt ?? null,
            status: campaign.status ?? 'draft',
          },
          html: rendered.html,
          isSample: !loaded,
          // Localized campaigns: every language, whether it is written and how many readers it has.
          languages: localization ? await campaignLanguages(ctx(req), id, list) : null,
          list: list
            ? {
                id: list.id,
                name: list.name,
                lastSyncedAt: list.lastSyncedAt ?? null,
                localeSegments: list.localeSegments ?? null,
                memberCount: list.memberCount ?? null,
                segmentId: list.segmentId ?? null,
                source: list.source,
              }
            : null,
          locale: locale ?? null,
          preheader: rendered.preheader,
          // Images a reader's mail client could not load: sending is refused until they are fixed.
          privateImages: imagesReadersCannotLoad(options, rendered),
          subject: rendered.subject,
          subscriber,
          text: rendered.text,
          variables,
        })
      }),
      method: 'post',
      path: '/:id/preview',
    },
    {
      handler: guarded(options.access.manage, async (req) => {
        const body = await readJson<{ locale: string; subscriber: SubscriberRef; to: string }>(req)
        const subscriber = await loadSubscriber(runtime, req, body.subscriber)
        const locale = localization
          ? toLocale(localization, body.locale || subscriber?.locale)
          : undefined
        const campaign = await loadCampaign(ctx(req), routeId(req), { locale })
        const result = await sendTest(ctx(req), campaign, {
          locale,
          subscriber,
          to: String(body.to ?? '').trim(),
        })
        return Response.json({ id: result.id, status: 'sent' })
      }),
      method: 'post',
      path: '/:id/test',
    },
    {
      handler: guarded(options.access.send, async (req) => {
        const body = await readJson<{ scheduledAt: string }>(req)
        const campaign = await sendCampaign(ctx(req), routeId(req), {
          scheduledAt: body.scheduledAt || undefined,
        })
        return Response.json({ campaign })
      }),
      method: 'post',
      path: '/:id/send',
    },
    {
      handler: guarded(options.access.send, async (req) => {
        const campaign = await cancelCampaign(ctx(req), routeId(req))
        return Response.json({ campaign })
      }),
      method: 'post',
      path: '/:id/cancel',
    },
    {
      // The page Live Preview shows beside the editor: it renders whatever the editor holds.
      handler: guarded(options.access.manage, (req) => {
        routeId(req)
        return Promise.resolve(
          new Response(livePreviewPage(), {
            headers: {
              'Cache-Control': 'no-store',
              'Content-Type': 'text/html; charset=utf-8',
              'X-Frame-Options': 'SAMEORIGIN',
            },
          }),
        )
      }),
      method: 'get',
      path: '/:id/live',
    },
    {
      handler: guarded(options.access.manage, async (req) => {
        const campaign = await refreshCampaign(ctx(req), routeId(req))
        return Response.json({ campaign })
      }),
      method: 'post',
      path: '/:id/refresh',
    },
  ]
}
